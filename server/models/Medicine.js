import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
  {
    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pharmacy',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    strength: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    form: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'lowStockThreshold must be an integer >= 0',
      },
    },
  },
  { timestamps: true }
);

medicineSchema.index({ pharmacyId: 1, name: 1, strength: 1, form: 1 }, { unique: true });

export const Medicine = mongoose.model('Medicine', medicineSchema);
