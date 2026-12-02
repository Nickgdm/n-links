// Automated tests for conversion and offer-building helpers.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require("node:path").join(__dirname, "../js/app.js"), "utf8");
const element = () => ({
  addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} },
  set textContent(v) {}, set value(v) {}, set innerHTML(v) {}, setAttribute() {},
  querySelector() { return null; }, focus() {}, scrollIntoView() {}, removeAttribute() {},
  dataset: {},
});
const sandbox = {
  window: { addEventListener() {} },
  document: { getElementById: () => element(), documentElement: { dataset: {} }, querySelector: () => null, addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: {}, location: { protocol: "http:", hostname: "localhost" },
  matchMedia: () => ({ matches: false }), setTimeout, clearTimeout,
  URL, URLSearchParams, Date, Math, confirm: () => true, console,
};
vm.runInNewContext(source, sandbox);
const { convertAmazonUrl, extractAsin, parseBRL, formatBRL, buildOfferText } = sandbox.window.NLink;
const tag = "minhatag-20";
const asin = "B0C1234567";
let assertions = 0;
function eq(actual, expected) { assert.equal(actual, expected); assertions++; }
function ok(value) { assert.ok(value); assertions++; }

// ASIN extraction and URL conversion.
eq(extractAsin(`/dp/${asin}`), asin);
eq(extractAsin(`/gp/product/${asin}`), asin);
eq(extractAsin(`/gp/aw/d/${asin}`), asin);
eq(extractAsin("/dp/not-an-asin"), null);
eq(convertAmazonUrl(`https://www.amazon.com.br/dp/${asin}`, "").ok, false);
eq(convertAmazonUrl("https://example.com/dp/B0C1234567", tag).ok, false);
eq(convertAmazonUrl("not a url", tag).ok, false);
eq(convertAmazonUrl(`https://www.amazon.com.br/gp/product/${asin}`, tag).affiliate, `https://www.amazon.com.br/dp/${asin}?tag=${tag}`);
eq(convertAmazonUrl(`https://amazon.com.br/gp/aw/d/${asin}?th=1#reviews`, tag).affiliate, `https://www.amazon.com.br/dp/${asin}?th=1&tag=${tag}`);
eq(convertAmazonUrl(`https://amazon.com.br/dp/${asin}?tag=${tag}`, tag).ok, true);
eq(convertAmazonUrl(`https://amazon.com.br/dp/${asin}?tag=outratag-20`, tag).ok, false);
eq(convertAmazonUrl(`https://amazon.com.br/dp/${asin}?tag=${tag}&tag=${tag}`, tag).affiliate, `https://www.amazon.com.br/dp/${asin}?tag=${tag}`);
eq(convertAmazonUrl(`https://amazon.com.br/dp/${asin}?TAG=outratag-20`, tag).ok, false);
eq(convertAmazonUrl(`https://amazon.com.br/dp/${asin}?TAG=${tag}`, tag).affiliate, `https://www.amazon.com.br/dp/${asin}?tag=${tag}`);
eq(convertAmazonUrl("https://amazon.com.br/produto/sem-asin", tag).ok, false);
const batch = [`https://amazon.com.br/dp/${asin}`, "https://example.org/product", `https://www.amazon.com.br/gp/aw/d/${asin}`].map(url => convertAmazonUrl(url, tag));
eq(batch.length, 3);
eq(batch.filter(item => item.ok).length, 2);
eq(batch.filter(item => !item.ok).length, 1);

// Brazilian currency parsing and formatting.
eq(parseBRL("R$ 1.299,90"), 1299.9);
eq(parseBRL("199,90"), 199.9);
eq(parseBRL("199.90"), 199.9);
eq(parseBRL(""), null);
eq(parseBRL("texto"), null);
eq(formatBRL(199.9), "R$ 199,90");

// Offer generation: discount, no false discount, coupon, disclosure and affiliate URL.
const affiliate = `https://www.amazon.com.br/dp/${asin}?tag=${tag}`;
const offer = buildOfferText({ name: "Fone Bluetooth", oldPrice: "299,90", currentPrice: "199,90", coupon: "JBL10", details: "Frete grátis", affiliate });
ok(offer.includes("33% OFF"));
ok(offer.includes("De ~R$ 299,90~"));
ok(offer.includes("Por R$ 199,90!"));
ok(offer.includes("JBL10"));
ok(offer.includes("Frete grátis"));
ok(offer.includes(affiliate));
ok(offer.includes("O preço e a disponibilidade podem mudar a qualquer momento."));
ok(offer.includes("Como associado da Amazon, recebo por compras qualificadas."));
eq(offer.trim().split("\n").at(-1), "🩵 Amazon");
const noDiscount = buildOfferText({ name: "Produto", oldPrice: "100", currentPrice: "120", affiliate });
ok(!noDiscount.includes("OFF"));
ok(!noDiscount.includes("De ~"));
assert.throws(() => buildOfferText({ name: "", currentPrice: "10", affiliate }), /nome do produto/i); assertions++;
assert.throws(() => buildOfferText({ name: "Produto", currentPrice: "abc", affiliate }), /preço atual/i); assertions++;
assert.throws(() => buildOfferText({ name: "Produto", oldPrice: "valor errado", currentPrice: "10", affiliate }), /preço anterior/i); assertions++;
assert.throws(() => buildOfferText({ name: "Produto", currentPrice: "10", affiliate: "https://example.com" }), /link de afiliado válido/i); assertions++;

console.log(`OK: ${assertions} assertions passed.`);
