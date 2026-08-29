import { env } from "../config.js";
import { logger } from "../logger.js";

export interface CaptchaSolver {
  solve(imageBase64: string): Promise<string>;
  solveRecaptchaV2(siteKey: string, pageUrl: string): Promise<string>;
}

class TwoCaptchaSolver implements CaptchaSolver {
  constructor(private apiKey: string) {}

  async solve(imageBase64: string): Promise<string> {
    const submit = await fetch("https://2captcha.com/in.php", {
      method: "POST",
      body: new URLSearchParams({ key: this.apiKey, method: "base64", body: imageBase64 }),
    });
    const submitText = await submit.text();
    const id = submitText.split("|")[1];
    if (!id) throw new Error(`2Captcha submit failed: ${submitText}`);

    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch(`https://2captcha.com/res.php?key=${this.apiKey}&action=get&id=${id}`);
      const resultText = await result.text();
      if (resultText.startsWith("OK|")) return resultText.slice(3);
      if (resultText !== "CAPCHA_NOT_READY") throw new Error(`2Captcha error: ${resultText}`);
    }
    throw new Error("2Captcha timeout");
  }

  async solveRecaptchaV2(siteKey: string, pageUrl: string): Promise<string> {
    const submit = await fetch("https://2captcha.com/in.php", {
      method: "POST",
      body: new URLSearchParams({
        key: this.apiKey,
        method: "userrecaptcha",
        googlekey: siteKey,
        pageurl: pageUrl,
      }),
    });
    const submitText = await submit.text();
    const id = submitText.split("|")[1];
    if (!id) throw new Error(`2Captcha reCAPTCHA submit failed: ${submitText}`);

    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch(`https://2captcha.com/res.php?key=${this.apiKey}&action=get&id=${id}`);
      const resultText = await result.text();
      if (resultText.startsWith("OK|")) return resultText.slice(3);
      if (resultText !== "CAPCHA_NOT_READY") throw new Error(`2Captcha error: ${resultText}`);
    }
    throw new Error("2Captcha reCAPTCHA timeout");
  }
}

class AntiCaptchaSolver implements CaptchaSolver {
  constructor(private apiKey: string) {}

  async solve(imageBase64: string): Promise<string> {
    const create = await fetch("https://api.anti-captcha.com/createTask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientKey: this.apiKey,
        task: { type: "ImageToTextTask", body: imageBase64 },
      }),
    });
    const createData = (await create.json()) as { taskId: number; errorId: number };
    if (createData.errorId !== 0) throw new Error("Anti-Captcha task creation failed");

    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch("https://api.anti-captcha.com/getTaskResult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientKey: this.apiKey, taskId: createData.taskId }),
      });
      const data = (await result.json()) as { status: string; solution?: { text: string } };
      if (data.status === "ready" && data.solution) return data.solution.text;
    }
    throw new Error("Anti-Captcha timeout");
  }

  async solveRecaptchaV2(siteKey: string, pageUrl: string): Promise<string> {
    const create = await fetch("https://api.anti-captcha.com/createTask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientKey: this.apiKey,
        task: { type: "RecaptchaV2TaskProxyless", websiteURL: pageUrl, websiteKey: siteKey },
      }),
    });
    const createData = (await create.json()) as { taskId: number; errorId: number };
    if (createData.errorId !== 0) throw new Error("Anti-Captcha reCAPTCHA task creation failed");

    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch("https://api.anti-captcha.com/getTaskResult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientKey: this.apiKey, taskId: createData.taskId }),
      });
      const data = (await result.json()) as { status: string; solution?: { gRecaptchaResponse: string } };
      if (data.status === "ready" && data.solution) return data.solution.gRecaptchaResponse;
    }
    throw new Error("Anti-Captcha reCAPTCHA timeout");
  }
}

class CapSolverSolver implements CaptchaSolver {
  constructor(private apiKey: string) {}

  async solve(imageBase64: string): Promise<string> {
    const create = await fetch("https://api.capsolver.com/createTask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientKey: this.apiKey,
        task: { type: "ImageToTextTask", body: imageBase64 },
      }),
    });
    const createData = (await create.json()) as { taskId: string; errorId: number };
    if (createData.errorId !== 0) throw new Error("CapSolver task creation failed");

    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch("https://api.capsolver.com/getTaskResult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientKey: this.apiKey, taskId: createData.taskId }),
      });
      const data = (await result.json()) as { status: string; solution?: { text: string } };
      if (data.status === "ready" && data.solution) return data.solution.text;
    }
    throw new Error("CapSolver timeout");
  }

  async solveRecaptchaV2(siteKey: string, pageUrl: string): Promise<string> {
    const create = await fetch("https://api.capsolver.com/createTask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientKey: this.apiKey,
        task: { type: "ReCaptchaV2TaskProxyLess", websiteURL: pageUrl, websiteKey: siteKey },
      }),
    });
    const createData = (await create.json()) as { taskId: string; errorId: number };
    if (createData.errorId !== 0) throw new Error("CapSolver reCAPTCHA task creation failed");

    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const result = await fetch("https://api.capsolver.com/getTaskResult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientKey: this.apiKey, taskId: createData.taskId }),
      });
      const data = (await result.json()) as { status: string; solution?: { gRecaptchaResponse: string } };
      if (data.status === "ready" && data.solution) return data.solution.gRecaptchaResponse;
    }
    throw new Error("CapSolver reCAPTCHA timeout");
  }
}

export function createCaptchaSolver(provider: string, apiKey: string): CaptchaSolver {
  switch (provider) {
    case "anticaptcha":
      return new AntiCaptchaSolver(apiKey);
    case "capsolver":
      return new CapSolverSolver(apiKey);
    case "2captcha":
    default:
      return new TwoCaptchaSolver(apiKey);
  }
}
