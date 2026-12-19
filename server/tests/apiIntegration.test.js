import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { seedSampleBillIfEmpty } from './fixtures/sampleBillFixture.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONGOD_PATH = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const TEST_PORT = 27019;

let mongodProc = null;
let tempDbDir = '';
let httpServer = null;
let baseUrl = '';

async function startMongod() {
  tempDbDir = path.join(__dirname, '..', `.tmp_test_db_${Date.now()}`);
  fs.mkdirSync(tempDbDir, { recursive: true });
  mongodProc = spawn(MONGOD_PATH, ['--dbpath', tempDbDir, '--port', String(TEST_PORT), '--bind_ip', '127.0.0.1'], {
    stdio: 'ignore',
  });

  const uri = `mongodb://127.0.0.1:${TEST_PORT}/material_billing_test`;
  for (let i = 0; i < 30; i++) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 500 });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new Error('Timed out waiting for test mongod');
}

async function api(route, opts = {}) {
  const res = await fetch(`${baseUrl}/api${route}`, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, buffer: buf, contentType };
  }
  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await startMongod();
  await seedSampleBillIfEmpty();
  const app = createApp();
  httpServer = app.listen(0);
  const address = httpServer.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await mongoose.disconnect();
  if (mongodProc) {
    await new Promise((resolve) => {
      mongodProc.once('exit', resolve);
      mongodProc.kill();
      setTimeout(resolve, 2000);
    });
  }
  if (tempDbDir && fs.existsSync(tempDbDir)) {
    try {
      fs.rmSync(tempDbDir, { recursive: true, force: true });
    } catch {
      // Ignore transient Windows handle lock cleanup
    }
  }
});

test('Sample bill Mr. Umesh Jagwani is seeded and produces full summary + PDF', async () => {
  const { status, data: projects } = await api('/projects');
  assert.equal(status, 200);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].customer.name, 'Mr. Umesh Jagwani');
  assert.equal(projects[0].projectNumber, 'BILL-001');

  const projectId = projects[0]._id;
  const { data: summary } = await api(`/projects/${projectId}/summary`);
  assert.equal(summary.rooms.length, 8);
  assert.equal(summary.totals.totalPaid, 175000);
  assert.ok(summary.totals.netPayable > 200000);

  const pdfRes = await api(`/projects/${projectId}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.buffer.subarray(0, 5).toString(), '%PDF-');
});

test('Full end-to-end SRS workflow: Customer -> Project -> Rooms -> Units -> Categories -> Rows -> Deduction -> Invoice -> Payments', async () => {
  // 1. Create Customer
  const custRes = await api('/customers', {
    method: 'POST',
    body: { name: 'Ramesh Kulkarni', mobile: '9999988888', address: 'Pune' },
  });
  assert.equal(custRes.status, 201);
  const customerId = custRes.data._id;

  // 2. Create Project
  const projRes = await api('/projects', {
    method: 'POST',
    body: { customerId, projectName: 'Kulkarni Flat Work', calculationMode: 'exact_inches' },
  });
  assert.equal(projRes.status, 201);
  assert.equal(projRes.data.rooms.length, 0);
  const projectId = projRes.data.project._id;

  // 3. Add Room Hall + Window 1 & Window 2
  const roomRes = await api(`/projects/${projectId}/rooms`, {
    method: 'POST',
    body: { name: 'Hall', createDefaultUnit: true, defaultUnitName: 'Window 1' },
  });
  assert.equal(roomRes.status, 201);
  const hallRoom = roomRes.data.summary.rooms.find((r) => r.name === 'Hall');
  assert.ok(hallRoom);
  const window1 = hallRoom.units[0];

  const unit2Res = await api(`/rooms/${hallRoom._id}/units`, {
    method: 'POST',
    body: { name: 'Window 2', unitType: 'Window' },
  });
  assert.equal(unit2Res.status, 201);

  // 4. Add measurement rows on Window 1 FB group: 2.9 x 3 = 8.25, 4.0 x 2 = 8, 5.6 x 1 = 5.5 -> 21.75
  const fbGroup = window1.groups.find((g) => g.categoryNameSnapshot.includes('Full Body'));
  assert.ok(fbGroup);

  await api(`/measurement-groups/${fbGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'FB', lengthInput: '2.9', nag: 3 },
  });
  await api(`/measurement-groups/${fbGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'FB', lengthInput: '4.0', nag: 2 },
  });
  const row3Res = await api(`/measurement-groups/${fbGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'Patti', lengthInput: '5.6', nag: 1 },
  });
  assert.equal(row3Res.status, 201);
  assert.equal(row3Res.data.group.categoryTotal, 21.75);

  // Reject invalid inches 2.12
  const badRow = await api(`/measurement-groups/${fbGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'FB', lengthInput: '2.12', nag: 1 },
  });
  assert.equal(badRow.status, 400);

  // 5. Create custom category & attach to Window 1 with deduction
  const customCatRes = await api('/categories', {
    method: 'POST',
    body: { name: 'Machine Patti', calculationType: 'feet_inches_nag', defaultRate: 50, unitLabel: 'ft' },
  });
  assert.equal(customCatRes.status, 201);

  const attachRes = await api(`/units/${window1._id}/measurement-groups`, {
    method: 'POST',
    body: { categoryId: customCatRes.data._id },
  });
  assert.equal(attachRes.status, 201);
  const mpGroup = attachRes.data.group;

  await api(`/measurement-groups/${mpGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'Machine Patti', lengthInput: '10', nag: 1 },
  });
  const deductRes = await api(`/measurement-groups/${mpGroup._id}/rows`, {
    method: 'POST',
    body: { label: 'Deduction', lengthInput: '2', nag: 1, isDeduction: true },
  });
  assert.equal(deductRes.data.group.categoryTotal, 8);
  assert.equal(deductRes.data.group.amountTotal, 400);

  // 6. Single Window Summary & PDF
  const winSummary = await api(`/units/${window1._id}/summary`);
  assert.equal(winSummary.status, 200);
  const winPdf = await api(`/units/${window1._id}/pdf`);
  assert.equal(winPdf.status, 200);
  assert.equal(winPdf.buffer.subarray(0, 5).toString(), '%PDF-');

  // 7. Generate immutable invoice snapshot, then change rate and verify old invoice is unchanged
  const invRes = await api(`/projects/${projectId}/invoices`, {
    method: 'POST',
    body: { scopeType: 'project', documentType: 'Invoice' },
  });
  assert.equal(invRes.status, 201);
  const originalNetPayable = invRes.data.netPayable;

  // Change FB rate on project from 65 -> 100
  await api(`/projects/${projectId}`, {
    method: 'PATCH',
    body: {
      categoryRates: [{ categoryId: fbGroup.categoryId, categoryName: fbGroup.categoryNameSnapshot, rate: 100 }],
    },
  });

  // Saved invoice snapshot must retain originalNetPayable!
  const fetchedInv = await api(`/invoices/${invRes.data._id}`);
  assert.equal(fetchedInv.data.netPayable, originalNetPayable);

  // 8. Partial payments & balance check
  const pay1 = await api(`/projects/${projectId}/payments`, {
    method: 'POST',
    body: { amount: 500, paymentMode: 'UPI' },
  });
  assert.equal(pay1.status, 201);
  assert.equal(pay1.data.summary.totals.totalPaid, 500);
  assert.equal(
    pay1.data.summary.totals.remainingBalance,
    pay1.data.summary.totals.netPayable - 500
  );

  const invPdf = await api(`/invoices/${invRes.data._id}/pdf`);
  assert.equal(invPdf.status, 200);
  assert.equal(invPdf.buffer.subarray(0, 5).toString(), '%PDF-');
});

test('Default calculation method is saved per project/bill and unaffected when global settings update later', async () => {
  // Set global default to notebook_truncate
  const set1 = await api('/settings', {
    method: 'PATCH',
    body: { calculationMode: 'notebook_truncate', amountRounding: 'floor' },
  });
  assert.equal(set1.status, 200);

  const cust = await api('/customers', {
    method: 'POST',
    body: { name: 'Settings Isolation Customer' },
  });

  // Create Project A without specifying calculationMode (inherits notebook_truncate)
  const projA = await api('/projects', {
    method: 'POST',
    body: { customerId: cust.data._id, projectName: 'Bill A Notebook', createDefaultRoom: true },
  });
  assert.equal(projA.status, 201);
  assert.equal(projA.data.project.calculationMode, 'notebook_truncate');

  const groupA = projA.data.rooms[0].units[0].groups[0];
  const rowA = await api(`/measurement-groups/${groupA._id}/rows`, {
    method: 'POST',
    body: { lengthInput: '4.10', nag: 3 },
  });
  assert.equal(rowA.data.group.categoryTotal, 14.49);

  // Save invoice snapshot for Bill A and verify calculation method is stored with the bill
  const invA = await api(`/projects/${projA.data.project._id}/invoices`, {
    method: 'POST',
    body: { scopeType: 'project', documentType: 'Invoice' },
  });
  assert.equal(invA.status, 201);
  assert.equal(invA.data.calculationMethodSnapshot, 'notebook_truncate');
  assert.equal(invA.data.projectSnapshot.calculationMode, 'notebook_truncate');

  // Update global default to exact_inches
  const set2 = await api('/settings', {
    method: 'PATCH',
    body: { calculationMode: 'exact_inches', amountRounding: 'nearest' },
  });
  assert.equal(set2.status, 200);

  // Existing Project A & saved Invoice A must stay on notebook_truncate (14.49)
  const rowA2 = await api(`/measurement-groups/${groupA._id}/rows`, {
    method: 'POST',
    body: { lengthInput: '4.10', nag: 3 },
  });
  assert.equal(rowA2.data.group.categoryTotal, 28.98); // 14.49 + 14.49
  const fetchedInvA = await api(`/invoices/${invA.data._id}`);
  assert.equal(fetchedInvA.data.calculationMethodSnapshot, 'notebook_truncate');

  // Newly created Project B picks up the updated global default (exact_inches -> 14.50)
  const projB = await api('/projects', {
    method: 'POST',
    body: { customerId: cust.data._id, projectName: 'Bill B Exact', createDefaultRoom: true },
  });
  assert.equal(projB.data.project.calculationMode, 'exact_inches');
  const groupB = projB.data.rooms[0].units[0].groups[0];
  const rowB = await api(`/measurement-groups/${groupB._id}/rows`, {
    method: 'POST',
    body: { lengthInput: '4.10', nag: 3 },
  });
  assert.equal(rowB.data.group.categoryTotal, 14.5);

  // Server-side pagination returns sliced items + totalCount + totalPages
  const page1 = await api('/projects?page=1&limit=2');
  assert.equal(page1.status, 200);
  assert.equal(page1.data.items.length, 2);
  assert.equal(page1.data.limit, 2);
  assert.ok(page1.data.totalCount >= 4);
  assert.ok(page1.data.totalPages >= 2);

  // Lite mode omits heavy summary totals for fast header switcher queries
  const liteRes = await api('/projects?lite=true&limit=2');
  assert.equal(liteRes.status, 200);
  assert.equal(liteRes.data.items.length, 2);
  assert.equal(liteRes.data.items[0].totals, undefined);

  // Customer pagination & lite mode
  const custPage = await api('/customers?page=1&limit=2');
  assert.equal(custPage.status, 200);
  assert.equal(custPage.data.items.length, 2);
  assert.ok(custPage.data.totalCount >= 3);
  assert.ok(custPage.data.totalPages >= 2);

  const custLite = await api('/customers?lite=true&limit=1');
  assert.equal(custLite.status, 200);
  assert.equal(custLite.data.items.length, 1);
  assert.equal(custLite.data.items[0].totalBilled, undefined);
  assert.ok(custLite.data.totalCount >= 3);
});

test('Project hierarchyMode supports Floor -> Flat/Room -> Window 3-level billing and PDFs', async () => {
  const cRes = await api('/customers', {
    method: 'POST',
    body: { name: 'Gera Builder', mobile: '9322330456' },
  });
  assert.equal(cRes.status, 201);

  const pRes = await api('/projects', {
    method: 'POST',
    body: {
      customerId: cRes.data._id,
      projectName: 'Gera Tower A',
      hierarchyMode: 'project',
    },
  });
  assert.equal(pRes.status, 201);
  assert.equal(pRes.data.project.hierarchyMode, 'project');

  const floorRes = await api(`/projects/${pRes.data.project._id}/rooms`, {
    method: 'POST',
    body: { name: 'Third Floor' },
  });
  assert.equal(floorRes.status, 201);

  const flatRes = await api(`/rooms/${floorRes.data.room._id}/units`, {
    method: 'POST',
    body: { name: 'Office 618' },
  });
  assert.equal(flatRes.status, 201);
  // Flat container in project mode should not auto-attach categories directly
  const flatSummaryEmpty = await api(`/units/${flatRes.data.unit._id}/summary`);
  assert.equal(flatSummaryEmpty.data.rooms[0].units[0].groups.length, 0);

  const win1Res = await api(`/rooms/${floorRes.data.room._id}/units`, {
    method: 'POST',
    body: { name: 'Window 1', parentUnitId: flatRes.data.unit._id },
  });
  assert.equal(win1Res.status, 201);
  assert.equal(String(win1Res.data.unit.parentUnitId), String(flatRes.data.unit._id));

  const catRes = await api('/categories', {
    method: 'POST',
    body: { name: 'Granite Frame', calculationType: 'feet_inches_nag', defaultRate: 100 },
  });
  assert.equal(catRes.status, 201);

  const grpRes = await api(`/units/${win1Res.data.unit._id}/measurement-groups`, {
    method: 'POST',
    body: { categoryId: catRes.data._id },
  });
  assert.equal(grpRes.status, 201);

  const rowRes = await api(`/measurement-groups/${grpRes.data.group._id}/rows`, {
    method: 'POST',
    body: { lengthInput: '3.0', nag: 2 },
  });
  assert.equal(rowRes.status, 201);
  assert.equal(rowRes.data.summary.totals.categoriesSubtotal, 600);
  assert.equal(rowRes.data.summary.rooms[0].units[0].windows[0].unitTotal, 600);
  assert.equal(rowRes.data.summary.rooms[0].units[0].unitTotal, 600);

  // Flat-level summary & invoice snapshot should include child window measurements
  const flatSum = await api(`/units/${flatRes.data.unit._id}/summary`);
  assert.equal(flatSum.status, 200);
  assert.equal(flatSum.data.totals.netPayable, 600);

  const invRes = await api(`/projects/${pRes.data.project._id}/invoices`, {
    method: 'POST',
    body: { scopeType: 'flat', scopeId: flatRes.data.unit._id, documentType: 'Invoice' },
  });
  assert.equal(invRes.status, 201);
  assert.equal(invRes.data.netPayable, 600);

  const pdfRes = await fetch(`${baseUrl}/api/projects/${pRes.data.project._id}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');

  // Verify Architect Excel sheet has dynamic category columns and no ₹ amounts
  const cat2Res = await api('/categories', {
    method: 'POST',
    body: { name: 'Polish', calculationType: 'feet_inches_nag', defaultRate: 40 },
  });
  const grp2Res = await api(`/units/${win1Res.data.unit._id}/measurement-groups`, {
    method: 'POST',
    body: { categoryId: cat2Res.data._id },
  });
  await api(`/measurement-groups/${grp2Res.data.group._id}/rows`, {
    method: 'POST',
    body: { lengthInput: '4.0', nag: 1 },
  });

  const excelRes = await fetch(`${baseUrl}/api/projects/${pRes.data.project._id}/excel`);
  assert.equal(excelRes.status, 200);
  assert.equal(
    excelRes.headers.get('content-type'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  const wb = new ExcelJS.Workbook();
  const ab = await excelRes.arrayBuffer();
  await wb.xlsx.load(Buffer.from(ab));
  const sheet = wb.getWorksheet('Measurement Sheet');
  assert.ok(sheet);
  assert.equal(sheet.getRow(4).getCell(1).value, 'Area / Category');
  assert.equal(sheet.getRow(4).getCell(2).value, 'Measurement');
  assert.equal(sheet.getRow(4).getCell(3).value, 'Granite Frame (ft)');
  assert.equal(sheet.getRow(4).getCell(4).value, 'Polish (ft)');
  // Granite row has result 6 in col 3 and empty col 4; Polish row has result 4 in col 4
  assert.equal(sheet.getRow(8).getCell(1).value, 'Granite Frame');
  assert.equal(sheet.getRow(8).getCell(3).value, 6);
  assert.equal(sheet.getRow(8).getCell(4).value, null);
  assert.equal(sheet.getRow(9).getCell(1).value, 'Polish');
  assert.equal(sheet.getRow(9).getCell(4).value, 4);
  // Total row uses SUM formulas for each category column
  const totalRow = sheet.getRow(sheet.rowCount);
  assert.equal(totalRow.getCell(1).value, 'TOTAL');
  assert.equal(totalRow.getCell(3).value.result, 6);
  assert.equal(totalRow.getCell(4).value.result, 4);
});

test('Login, cookie session, and logout protect API endpoints when requireAuth is enabled', async () => {
  // Enable requireAuth
  const enableRes = await api('/settings', {
    method: 'PATCH',
    body: { requireAuth: true },
  });
  assert.equal(enableRes.status, 200);
  assert.equal(enableRes.data.requireAuth, true);

  // Public status works without auth and reports requireAuth=true, authenticated=false
  const statusBefore = await api('/auth/status');
  assert.equal(statusBefore.status, 200);
  assert.equal(statusBefore.data.requireAuth, true);
  assert.equal(statusBefore.data.authenticated, false);

  // Unauthenticated access to protected endpoints fails with 401
  const unauthProjects = await api('/projects');
  assert.equal(unauthProjects.status, 401);

  // Login works even when requireAuth is true and sets httpOnly cookie
  const loginRaw = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'owner', password: 'owner123' }),
  });
  assert.equal(loginRaw.status, 200);
  const loginData = await loginRaw.json();
  assert.ok(loginData.token);
  assert.equal(loginData.user.username, 'owner');
  const setCookie = loginRaw.headers.get('set-cookie') || '';
  assert.ok(setCookie.includes('mb_auth_token='));
  const cookiePair = setCookie.split(';')[0];

  // Cookie authenticates subsequent requests
  const authedMe = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookiePair },
  });
  assert.equal(authedMe.status, 200);
  const meJson = await authedMe.json();
  assert.equal(meJson.user.username, 'owner');

  // Logout clears cookie
  const logoutRaw = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
  assert.equal(logoutRaw.status, 200);
  const clearedCookie = logoutRaw.headers.get('set-cookie') || '';
  assert.ok(clearedCookie.includes('mb_auth_token=;'));

  // Backup endpoint has been removed
  const backupRes = await fetch(`${baseUrl}/api/settings/backup`, {
    headers: { Cookie: cookiePair },
  });
  assert.equal(backupRes.status, 404);

  // Admin creates a staff user with restricted allowedPages
  const createStaff = await fetch(`${baseUrl}/api/auth/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
    body: JSON.stringify({
      name: 'Staff One',
      username: 'staff1',
      password: 'password123',
      role: 'staff',
      allowedPages: ['projects', 'customers'],
    }),
  });
  assert.equal(createStaff.status, 201);
  const staffUser = await createStaff.json();
  assert.deepEqual(staffUser.allowedPages, ['projects', 'customers']);

  // Staff logs in and gets only granted pages
  const staffLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'staff1', password: 'password123' }),
  });
  assert.equal(staffLogin.status, 200);
  const staffCookie = (staffLogin.headers.get('set-cookie') || '').split(';')[0];

  const staffMe = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: staffCookie },
  });
  const staffMeData = await staffMe.json();
  assert.deepEqual(staffMeData.user.allowedPages, ['projects', 'customers']);

  // Staff is blocked from admin-only user management
  const staffAdminCheck = await fetch(`${baseUrl}/api/auth/users`, {
    headers: { Cookie: staffCookie },
  });
  assert.equal(staffAdminCheck.status, 403);

  // Admin updates staff allowedPages and live session sees update immediately
  const patchStaff = await fetch(`${baseUrl}/api/auth/users/${staffUser._id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
    body: JSON.stringify({ allowedPages: ['customers'] }),
  });
  assert.equal(patchStaff.status, 200);

  const staffMeAfterPatch = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: staffCookie },
  });
  const staffMeAfterPatchData = await staffMeAfterPatch.json();
  assert.deepEqual(staffMeAfterPatchData.user.allowedPages, ['customers']);

  // Deleting staff user immediately invalidates their session cookie
  const delStaff = await fetch(`${baseUrl}/api/auth/users/${staffUser._id}`, {
    method: 'DELETE',
    headers: { Cookie: cookiePair },
  });
  assert.equal(delStaff.status, 200);

  const staffAfterDel = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: staffCookie },
  });
  assert.equal(staffAfterDel.status, 401);
});
