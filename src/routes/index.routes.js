import { Router } from "express";
import routerApi from "./api.routes.js";

const router = Router();

router.use("/", routerApi);

export default router;
