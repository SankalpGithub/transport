import express, { type Express } from "express";
import pool from "./config/db.js";
import shopRouter from "./routes/shop.routes.js";
import transactionRouter from "./routes/transaction.routes.js";
import vehicleRouter from "./routes/vehicle.routes.js";
import commodityRouter from "./routes/commodity.routes.js";

const app: Express = express();

app.use(express.json());
app.use("/api/shops", shopRouter);
app.use("/api/transactions", transactionRouter);
app.use("/api/vehicles", vehicleRouter);
app.use("/api/commodities", commodityRouter);

export default app;
