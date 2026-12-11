import { defineHandler } from "void";
import { isProduction, robotsTxt } from "../src/lib/site";

export const GET = defineHandler((c) => c.text(robotsTxt(isProduction(c.req.url))));
