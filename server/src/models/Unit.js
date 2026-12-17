import mongoose from 'mongoose';

const unitSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    parentUnitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Unit',
      default: null,
      index: true,
    },
    name: { type: String, required: [true, 'Unit / Window name is required'], trim: true },
    unitType: { type: String, default: 'Window', trim: true },
    sortOrder: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

unitSchema.index({ roomId: 1, sortOrder: 1 });

export const Unit = mongoose.model('Unit', unitSchema);
