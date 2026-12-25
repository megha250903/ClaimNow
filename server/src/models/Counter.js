import mongoose from "mongoose";

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model("Counter", counterSchema);

export async function nextClaimCode() {
  const counter = await Counter.findOneAndUpdate(
    { _id: "claim" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `CLM-${String(counter.seq).padStart(4, "0")}`;
}
