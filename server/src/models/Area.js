import mongoose from 'mongoose';

const areaSchema = new mongoose.Schema(
  {
    city: { type: String, required: true, index: true },
    locality: { type: String, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    rentRanges: {
      oneBhkMin: { type: Number, required: true },
      oneBhkMax: { type: Number, required: true },
      twoBhkMin: { type: Number, required: true },
      twoBhkMax: { type: Number, required: true },
    },
    safetyRating: { type: Number, min: 1, max: 5, required: true },
    transport: {
      metroNearby: { type: Boolean, default: false },
      busFrequency: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
      commuteScore: { type: Number, min: 1, max: 10, default: 7 },
    },
    groceryAndFood: { type: [String], default: [] },
    communityFromStates: { type: [String], default: [] },
  },
  { timestamps: true }
);

areaSchema.index({ location: '2dsphere' });

export const Area = mongoose.model('Area', areaSchema);
