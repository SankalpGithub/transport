import express, { type Express } from "express";
import pool from "./config/db.js";
import shopRouter from "./routes/shop.routes.js";
import transactionRouter from "./routes/transaction.routes.js";
import vehicleRouter from "./routes/vehicle.routes.js";

const app: Express = express();

app.use(express.json());
app.use("/api/shops", shopRouter);
app.use("/api/transactions", transactionRouter);
app.use("/api/vehicles", vehicleRouter);

export default app;
