// Reuse existing page text. The build adapter omits only site chrome and head tags.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import About from "../src/pages/marketing/About";
import Careers from "../src/pages/marketing/Careers";
import Contact from "../src/pages/marketing/Contact";
import Cookies from "../src/pages/marketing/Cookies";
import Gdpr from "../src/pages/marketing/Gdpr";
import Privacy from "../src/pages/marketing/Privacy";
import Roadmap from "../src/pages/marketing/Roadmap";
import Security from "../src/pages/marketing/Security";
import Terms from "../src/pages/marketing/Terms";

const pages = { "/about": About, "/careers": Careers, "/contact": Contact, "/cookies": Cookies,
  "/gdpr": Gdpr, "/privacy": Privacy, "/roadmap": Roadmap, "/security": Security, "/terms": Terms };
export default Object.fromEntries(Object.entries(pages).map(([path, Page]) => [path,
  renderToStaticMarkup(createElement(StaticRouter, { location: path }, createElement(Page))),
]));