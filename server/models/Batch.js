import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pharmacy',
      required: true,
      index: true,
    },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be an integer >= 0',
      },
    },
    expiryDate: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

batchSchema.index({ pharmacyId: 1, medicineId: 1, batchNumber: 1 }, { unique: true });
batchSchema.index({ pharmacyId: 1, expiryDate: 1 });

export const Batch = mongoose.model('Batch', batchSchema);
