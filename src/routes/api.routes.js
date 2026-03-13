import { Router } from "express";
import { scrappingApi } from "../controller/api.controller.js";

const router = Router();

router.post('/', scrappingApi)

export default router;