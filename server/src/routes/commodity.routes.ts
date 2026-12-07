import { Router } from "express";
import {
  createCommodity,
  deleteCommodity,
  getCommodityById,
  getCommodities,
  updateCommodity,
} from "../controller/commodity.controller.js";

const commodityRouter: Router = Router();

commodityRouter.post("/", createCommodity);
commodityRouter.get("/", getCommodities);
commodityRouter.get("/:id", getCommodityById);
commodityRouter.patch("/:id", updateCommodity);
commodityRouter.delete("/:id", deleteCommodity);

export default commodityRouter;
