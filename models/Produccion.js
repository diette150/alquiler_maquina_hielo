import mongoose from "mongoose";

const Schema = mongoose.Schema;

const ProduccionSchema = new Schema({
  machineID: { type: String, required: true },
  produccion: { type: Number, required: true },
  fecha: { type: Date, required: true, default: Date.now }
});

export default mongoose.model("Produccion", ProduccionSchema);