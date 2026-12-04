import { Router } from "express";
import {
  createShop,
  deleteShop,
  getShopById,
  getShops,
  updateShop,
} from "../controller/shop.controller.js";

const shopRouter: Router = Router();

shopRouter.post("/", createShop);
shopRouter.get("/", getShops);
shopRouter.get("/:id", getShopById);
shopRouter.patch("/:id", updateShop);
shopRouter.delete("/:id", deleteShop);

export default shopRouter;
