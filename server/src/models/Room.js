import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    name: { type: String, required: [true, 'Room / Area name is required'], trim: true },
    sortOrder: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

roomSchema.index({ projectId: 1, sortOrder: 1 });

export const Room = mongoose.model('Room', roomSchema);
