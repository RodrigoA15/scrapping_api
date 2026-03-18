import puppeteer from "puppeteer";

const loginDataSearch = async (url, username, password) => {
  let browser;

  try {
    browser = await puppeteer.launch({
      headless: false,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    const page = await browser.newPage();
    await page.setDefaultNavigationTimeout(60000);

    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("input[id='username']", { visible: true });
    await page.type("input[id='username']", username, { delay: 50 });
    await page.type("input[id='password']", password, { delay: 50 });

    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2" }),
      page.click(".login-btn"),
    ]);

    console.log("Login exitoso");

    return { browser, page };
  } catch (err) {
    console.error("Error durante el login:", err);
    if (browser) await browser.close();
    throw new Error("Fallo la autenticación en la intranet.");
  }
};

const executeDataSearch = async (page) => {
  try {
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await page.waitForSelector("#nav", { visible: true });

    await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll("#nav a"));
      const target = links.find((el) => el.textContent.includes("Data Search"));
      if (target) target.click();
    });

    await delay(30000);

    await page.waitForSelector("#dvRemoteHost", { visible: true });
    await page.select(
      '#dvRemoteHost select[ng-model="params.romoteHost"]',
      "1",
    );
    await page.evaluate(() => {
      const select = document.querySelector(
        '#dvRemoteHost select[ng-model="params.romoteHost"]',
      );
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const selectSelector = 'select[ng-model="params.sendFlag"]';

    await page.waitForFunction(
      (sel) => !document.querySelector(sel).disabled,
      {},
      selectSelector,
    );

    await page.select(selectSelector, "0");

    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, selectSelector);

    const searchButton = await page.waitForSelector(
      'button[ng-click="search()"]',
      {
        visible: true,
      },
    );

    await searchButton.click();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await page.waitForSelector(".table-footer", { visible: true });

    const totalText = await page.evaluate(() => {
      const labels = Array.from(document.querySelectorAll(".table-page-label"));

      const totalLabel = labels.find((el) => el.textContent.includes("Total"));
      return totalLabel ? totalLabel.innerText.trim() : null;
    });

    console.log("Resultado capturado:", totalText);

    const count = totalText ? totalText.match(/\d+/)[0] : 0;
    return count;
  } catch (error) {
    console.error("Error durante la ejecución:", error);
    throw new Error("Falló la ejecución al intentar clickear Data Search.");
  }
};

export const scrappingDataSearch = async (req, res) => {
  const URLS = [
    "http://192.168.26.3/doc/page/login.asp",
    "http://192.168.26.5/doc/page/login.asp",
    "http://192.168.26.7/doc/page/login.asp",
  ];
  const USER = "operaciones";
  const PASS = "P0p4y4n2022++";

  const results = [];

  try {
    for (const url of URLS) {
      let currentBrowser;
      try {
        console.log(`Iniciando scrapping en: ${url}`);
        const session = await loginDataSearch(url, USER, PASS);
        currentBrowser = session.browser;

        const totalCount = await executeDataSearch(session.page);

        results.push({
          ip: url.match(/\d+\.\d+\.\d+\.\d+/)[0],
          success: true,
          totalItems: totalCount,
        });
      } catch (err) {
        console.error(`Error en la IP ${url}:`, err.message);
        results.push({
          ip: url,
          success: false,
          error: err.message,
        });
      } finally {
        if (currentBrowser) await currentBrowser.close();
      }
    }
    return res.status(200).json({
      success: true,
      message: "Proceso multi-dispositivo finalizado.",
      data: results,
    });
  } catch (error) {
    console.error("Error crítico general:", error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, error: error.message });
    }
  }
};
