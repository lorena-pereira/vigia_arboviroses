
import { Router } from "express";
import {
  salvarImportacao,
} from "../controllers/importacaoController.js";

const router = Router();

router.post("/salvar", salvarImportacao);

export default router;
