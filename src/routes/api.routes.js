import { Router } from "express";
import { scrappingApi } from "../controller/api.controller.js";
import { scrappingDataSearch } from "../controller/dataSearch.js";

const router = Router();

router.post("/", scrappingApi);
router.post("/data-search", scrappingDataSearch);

export default router;
