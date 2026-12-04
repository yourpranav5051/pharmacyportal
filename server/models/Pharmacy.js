import mongoose from 'mongoose';

const pharmacySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    nearExpiryDays: {
      type: Number,
      default: 60,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isInteger,
        message: 'nearExpiryDays must be an integer',
      },
    },
  },
  { timestamps: true }
);

export const Pharmacy = mongoose.model('Pharmacy', pharmacySchema);
