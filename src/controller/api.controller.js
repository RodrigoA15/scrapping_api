import puppeteer from "puppeteer";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { URL_INTRANET, USER_PASS, USER_PROD } from "../config/config.js";

const loginIntranet = async (url, username, password) => {
  let browser;
  try {
    browser = await puppeteer.launch({
      browser: "firefox",
      headless: "new",
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setDefaultNavigationTimeout(60000);

    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("input[name='UserName']", { visible: true });
    await page.type("input[name='UserName']", username, { delay: 50 });
    await page.type("input[name='UserPass']", password, { delay: 50 });

    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2" }),
      page.click("#Submit1"),
    ]);

    console.log("Login exitoso");
    return { browser, page };
  } catch (error) {
    console.error("Error durante el login:", error);
    if (browser) await browser.close();
    throw new Error("Fallo la autenticación en la intranet.");
  }
};

const defaultDownloadPath = path.join(os.homedir(), "Downloads");

// Función para monitorear la carpeta de descargas
const waitForDownload = async (initialFiles, timeout = 45000) => {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkInterval = setInterval(() => {
      // 1. Validar el timeout
      if (Date.now() - startTime > timeout) {
        clearInterval(checkInterval);
        return reject(new Error("Tiempo de espera agotado para la descarga."));
      }

      try {
        // 2. Leer los archivos actuales en la carpeta de descargas
        const currentFiles = fs.readdirSync(defaultDownloadPath);

        // 3. Filtrar para encontrar solo los archivos que no estaban antes
        const newFiles = currentFiles.filter(
          (file) => !initialFiles.includes(file),
        );

        // 4. Si hay archivos nuevos, verificar que ya no se estén descargando
        if (newFiles.length > 0) {
          // Chrome usa .crdownload, Edge/otros pueden usar .tmp
          const isDownloading = newFiles.some(
            (file) => file.endsWith(".crdownload") || file.endsWith(".tmp"),
          );

          if (!isDownloading) {
            clearInterval(checkInterval);
            resolve(); // La descarga terminó
          }
        }
      } catch (err) {
        clearInterval(checkInterval);
        return reject(
          new Error("Error leyendo la carpeta de descargas: " + err.message),
        );
      }
    }, 1000); // Revisar cada segundo
  });
};

const generateApi = async (page, data) => {
  await page.waitForSelector(".container", { visible: true });

  const searchInput = "#ContentPlaceHolder1_TextBox1";
  const submitBtn = "input[type='submit']";

  for (const item of data) {
    try {
      await page.waitForSelector(searchInput, { visible: true, timeout: 5000 });

      // Limpiar y escribir el nuevo item
      await page.$eval(searchInput, (el) => (el.value = ""));
      await page.type(searchInput, item, { delay: 50 });

      // Guardar la lista de archivos EXACTA que hay en Descargas antes de hacer clic
      const initialFiles = fs.readdirSync(defaultDownloadPath);

      // Disparar la descarga
      await page.click(submitBtn);

      console.log(
        `Esperando descarga en la carpeta predeterminada para el item: ${item}...`,
      );

      // Esperar a que el nuevo archivo aparezca y se complete (máximo 45 segundos)
      await waitForDownload(initialFiles, 45000);

      console.log(
        `¡Descarga completada para: ${item}! Pasando al siguiente...`,
      );
    } catch (error) {
      console.error(
        `Falló la ejecución o descarga de "${item}". Detalle:`,
        error.message,
      );
    }
  }
};

export const scrappingApi = async (req, res) => {
  const { data } = req.body;

  // Validación de entrada
  if (!data || !Array.isArray(data)) {
    return res.status(400).json({
      success: false,
      message:
        "Formato de datos inválido. Se espera un array en la propiedad 'data'.",
    });
  }

  let browser;
  try {
    const session = await loginIntranet(URL_INTRANET, USER_PROD, USER_PASS);
    browser = session.browser;

    await generateApi(session.page, data);
    return res.status(200).json({
      success: true,
      message: "Proceso de scrapping finalizado correctamente.",
    });
  } catch (error) {
    console.error("Error crítico en scrappingApi:", error);
    return res.status(500).json({
      success: false,
      message: "Ocurrió un error en el servidor durante el procesamiento.",
      error: error,
    });
  } finally {
    if (browser) {
      await browser.close();
      console.log("Navegador cerrado y recursos liberados.");
    }
  }
};
