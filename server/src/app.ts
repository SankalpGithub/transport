import express, { type Express } from "express";
import vehicles from "./data/vehicles.json" with { type: "json" };
import pool from "./config/db.js";
import shopRouter from "./routes/shop.routes.js";
import transactionRouter from "./routes/transaction.routes.js";

const app: Express = express();

app.use(express.json());
app.use("/api/shops", shopRouter);
app.use("/api/transactions", transactionRouter);
app.get("/api/vehicles", (_req, res) => {
  res.status(200).json({ success: true, data: vehicles });
});

export default app;
