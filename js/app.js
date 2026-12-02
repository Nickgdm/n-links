(() => {
  "use strict";
  const KEYS = { tag: "nlink_tracking_id", theme: "nlink_theme", history: "nlink_history" };
  const AMAZON_HOSTS = new Set(["amazon.com.br", "www.amazon.com.br"]);
  const ASIN_PATTERN = /^[A-Z0-9]{10}$/;
  const $ = (id) => document.getElementById(id);
  let toastTimer;
  let activeAffiliateLink = "";
  let activeOfferText = "";
  let selectedImageUrl = "";
  let qrDataUrl = "";

  function cleanTag(tag) { return String(tag || "").trim(); }
  function extractAsin(pathname) {
    const patterns = [
      /\/dp\/([A-Z0-9]{10})(?:[/?]|$)/i,
      /\/gp\/product\/([A-Z0-9]{10})(?:[/?]|$)/i,
      /\/gp\/aw\/d\/([A-Z0-9]{10})(?:[/?]|$)/i
    ];
    for (const pattern of patterns) {
      const match = pathname.match(pattern);
      if (match && ASIN_PATTERN.test(match[1].toUpperCase())) return match[1].toUpperCase();
    }
    return null;
  }
  function convertAmazonUrl(rawUrl, tag) {
    const trackingId = cleanTag(tag);
    if (!trackingId) return { ok: false, reason: "Configure seu Tracking ID na engrenagem antes de converter." };
    let url;
    try { url = new URL(String(rawUrl || "").trim()); }
    catch { return { ok: false, reason: "URL inválida. Confira o endereço informado." }; }
    if (!["http:", "https:"].includes(url.protocol)) return { ok: false, reason: "Use um link HTTP ou HTTPS." };
    if (!AMAZON_HOSTS.has(url.hostname.toLowerCase())) return { ok: false, reason: "Domínio não compatível. Use amazon.com.br." };
    const asin = extractAsin(url.pathname);
    if (!asin) return { ok: false, reason: "Não foi possível identificar um ASIN em um formato de produto compatível." };
    const existingTags = [...url.searchParams.entries()].filter(([key]) => key.toLowerCase() === "tag").map(([, value]) => value);
    const conflictingTag = existingTags.find(value => value !== trackingId);
    if (conflictingTag) return { ok: false, reason: `Este link já contém outra tag (${conflictingTag}). Confira a tag antes de converter.` };
    const params = new URLSearchParams();
    for (const [key, value] of url.searchParams.entries()) if (key.toLowerCase() !== "tag") params.append(key, value);
    params.set("tag", trackingId);
    const result = new URL(`https://www.amazon.com.br/dp/${asin}`);
    result.search = params.toString();
    return { ok: true, asin, original: url.href, affiliate: result.href };
  }

  function parseBRL(value) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    let normalized = String(value).trim().replace(/R\$/gi, "").replace(/\s/g, "");
    if (normalized.includes(",")) normalized = normalized.replace(/\./g, "").replace(",", ".");
    const number = Number(normalized);
    return Number.isFinite(number) && number > 0 ? number : null;
  }
  function formatBRL(value) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  }
  function buildOfferText(data) {
    const name = String(data.name || "").trim();
    const current = parseBRL(data.currentPrice);
    if (!name) throw new Error("Informe o nome do produto.");
    if (!current) throw new Error("Informe um preço atual válido.");
    if (!data.affiliate || !/^https:\/\/www\.amazon\.com\.br\//.test(data.affiliate)) throw new Error("Gere um link de afiliado válido antes de montar a oferta.");
    const previous = parseBRL(data.oldPrice);
    if (String(data.oldPrice || "").trim() && !previous) throw new Error("Confira o preço anterior informado.");
    const lines = ["🔥 *OFERTA NA AMAZON!*", "", `🛍️ *${name}*`, ""];
    if (previous && previous > current) {
      const discount = Math.round((1 - current / previous) * 100);
      lines.push(`De ~${formatBRL(previous)}~`, `💰 *Por ${formatBRL(current)}!*`, `🏷️ *${discount}% OFF*`);
    } else {
      lines.push(`💰 *Por ${formatBRL(current)}!*`);
    }
    if (String(data.coupon || "").trim()) lines.push("", `🎟️ Cupom: *${String(data.coupon).trim()}*`);
    if (String(data.details || "").trim()) lines.push("", String(data.details).trim());
    lines.push("", "🛒 *Compre aqui:*", data.affiliate, "", "⚠️ O preço e a disponibilidade podem mudar a qualquer momento.", "", "Como associado da Amazon, recebo por compras qualificadas.", "", "🩵 Amazon");
    return lines.join("\n");
  }

  function readHistory() {
    try { const data = JSON.parse(localStorage.getItem(KEYS.history) || "[]"); return Array.isArray(data) ? data : []; }
    catch { return []; }
  }
  function saveHistory(items) {
    try { localStorage.setItem(KEYS.history, JSON.stringify(items.slice(0, 100))); }
    catch { showToast("Não foi possível salvar o histórico neste navegador."); }
  }
  function addHistory(result) {
    const items = readHistory();
    if (items.some(item => item.affiliate === result.affiliate)) return;
    items.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, asin: result.asin, original: result.original, affiliate: result.affiliate, createdAt: new Date().toISOString() });
    saveHistory(items); renderHistory();
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }
  function showToast(message) {
    const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
  }
  async function copyText(text, message) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const area = document.createElement("textarea"); area.value = text; area.style.position = "fixed"; area.style.opacity = "0";
        document.body.appendChild(area); area.select(); const copied = document.execCommand("copy"); area.remove();
        if (!copied) throw new Error("copy failed");
      }
      showToast(message || "Copiado!");
    } catch { showToast("Não foi possível copiar automaticamente. Selecione e copie o conteúdo."); }
  }
  function getTag() { return cleanTag(localStorage.getItem(KEYS.tag)); }
  function updateSettingsUI() {
    const tag = getTag(); $("tracking-id").value = tag;
    $("settings-status").textContent = tag ? "Tag salva" : "Não configurado";
    $("settings-status").classList.toggle("saved", Boolean(tag));
  }
  function resultMarkup(result, label) {
    if (!result.ok) return `<article class="result-card"><div class="result-top"><span class="result-title">${escapeHtml(label)}</span><span class="result-status error">Não convertido</span></div><div class="url-value">${escapeHtml(result.reason)}</div></article>`;
    return `<article class="result-card"><div class="result-top"><span class="result-title">${escapeHtml(label)} · ASIN ${escapeHtml(result.asin)}</span><span class="result-status">Link de afiliado gerado</span></div><div class="url-label">LINK VÁLIDO COM SUA TAG</div><div class="url-value">${escapeHtml(result.affiliate)}</div><div class="result-actions"><button class="copy-button" type="button" data-copy="${encodeURIComponent(result.affiliate)}">Copiar link</button></div></article>`;
  }
  function renderHistory() {
    const list = $("history-list"), items = readHistory();
    if (!items.length) { list.innerHTML = '<div class="empty-state">Ainda não há links no histórico. Seus links convertidos aparecerão aqui.</div>'; return; }
    list.innerHTML = items.map(item => `<article class="history-item"><div class="history-info"><strong>Produto ${escapeHtml(item.asin)}</strong><span>${escapeHtml(item.affiliate)}</span></div><div class="history-actions"><button class="copy-button" type="button" data-copy="${encodeURIComponent(item.affiliate)}">Copiar</button><button class="copy-button" type="button" data-delete="${escapeHtml(item.id)}" aria-label="Excluir item">Excluir</button></div></article>`).join("");
  }
  function setTheme(theme) {
    const value = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = value; localStorage.setItem(KEYS.theme, value);
    $("theme-toggle").textContent = value === "dark" ? "☀" : "☾";
    $("theme-toggle").setAttribute("aria-label", value === "dark" ? "Ativar tema claro" : "Ativar tema escuro");
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = value === "dark" ? "#12141d" : "#f5f6fa";
  }
  function showOfferEditor() {
    $("offer-editor").classList.remove("hidden"); $("offer-output").classList.add("hidden"); $("qr-panel").classList.add("hidden");
    $("product-name").focus();
  }
  function renderOffer(data) {
    activeOfferText = buildOfferText(data);
    $("output-product-name").textContent = data.name;
    const image = $("offer-output-image");
    if (selectedImageUrl) { image.src = selectedImageUrl; image.classList.remove("hidden"); }
    else { image.removeAttribute("src"); image.classList.add("hidden"); }
    const current = parseBRL(data.currentPrice), previous = parseBRL(data.oldPrice);
    const prices = $("output-prices");
    if (previous && previous > current) {
      const discount = Math.round((1 - current / previous) * 100);
      prices.innerHTML = `<span class="old-price">De ${formatBRL(previous)}</span><strong>Por ${formatBRL(current)}</strong><span class="discount-pill">${discount}% OFF</span>`;
    } else prices.innerHTML = `<strong>Por ${formatBRL(current)}</strong>`;
    const coupon = $("output-coupon");
    if (String(data.coupon || "").trim()) { coupon.textContent = `🎟️ Cupom: ${data.coupon.trim()}`; coupon.classList.remove("hidden"); }
    else coupon.classList.add("hidden");
    const details = $("output-details");
    if (String(data.details || "").trim()) { details.textContent = data.details.trim(); details.classList.remove("hidden"); }
    else details.classList.add("hidden");
    const link = $("output-link"); link.href = data.affiliate; link.textContent = data.affiliate;
    $("offer-output").classList.remove("hidden"); $("qr-panel").classList.add("hidden"); qrDataUrl = "";
    $("offer-output").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function resetImage() {
    if (selectedImageUrl) URL.revokeObjectURL(selectedImageUrl);
    selectedImageUrl = ""; $("product-image").value = ""; $("image-preview").removeAttribute("src"); $("image-preview-wrap").classList.add("hidden");
  }
  function generateQr() {
    const panel = $("qr-panel"), target = $("qr-code");
    if (!activeAffiliateLink) { showToast("Gere um link de afiliado primeiro."); return; }
    if (typeof QRCode === "undefined") { showToast("Não foi possível carregar o gerador de QR Code. Verifique sua conexão."); return; }
    target.innerHTML = ""; qrDataUrl = "";
    try {
      new QRCode(target, { text: activeAffiliateLink, width: 280, height: 280, correctLevel: QRCode.CorrectLevel.M });
      panel.classList.remove("hidden");
      window.setTimeout(() => {
        const canvas = target.querySelector("canvas");
        const image = target.querySelector("img");
        try {
          if (canvas) qrDataUrl = canvas.toDataURL("image/png");
          else if (image && image.src.startsWith("data:image")) qrDataUrl = image.src;
          if (qrDataUrl) $("download-qr").href = qrDataUrl;
          else showToast("O QR Code foi criado, mas não foi possível preparar o PNG.");
        } catch { showToast("Não foi possível exportar o QR Code em PNG."); }
      }, 120);
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch { showToast("Não foi possível gerar o QR Code."); }
  }

  $("settings-toggle").addEventListener("click", () => { updateSettingsUI(); $("settings-modal").classList.remove("hidden"); $("tracking-id").focus(); });
  $("settings-close").addEventListener("click", () => $("settings-modal").classList.add("hidden"));
  $("settings-modal").addEventListener("click", event => { if (event.target === $("settings-modal")) $("settings-modal").classList.add("hidden"); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") $("settings-modal").classList.add("hidden"); });
  $("tag-form").addEventListener("submit", event => {
    event.preventDefault(); const tag = cleanTag($("tracking-id").value);
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(tag)) { showToast("Informe um Tracking ID válido."); return; }
    localStorage.setItem(KEYS.tag, tag); updateSettingsUI(); $("settings-modal").classList.add("hidden"); showToast("Tracking ID salvo neste dispositivo.");
  });
  $("single-form").addEventListener("submit", event => {
    event.preventDefault(); const result = convertAmazonUrl($("single-url").value.trim(), getTag());
    $("single-result").innerHTML = resultMarkup(result, "Resultado");
    $("offer-editor").classList.add("hidden"); $("offer-output").classList.add("hidden"); activeAffiliateLink = ""; activeOfferText = ""; resetImage();
    if (result.ok) { activeAffiliateLink = result.affiliate; addHistory(result); showOfferEditor(); }
    else if (!getTag()) { $("settings-modal").classList.remove("hidden"); $("tracking-id").focus(); }
  });
  $("product-image").addEventListener("change", () => {
    const file = $("product-image").files && $("product-image").files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { showToast("Selecione um arquivo de imagem."); resetImage(); return; }
    if (file.size > 5 * 1024 * 1024) { showToast("A imagem deve ter no máximo 5 MB."); resetImage(); return; }
    if (selectedImageUrl) URL.revokeObjectURL(selectedImageUrl);
    selectedImageUrl = URL.createObjectURL(file); $("image-preview").src = selectedImageUrl; $("image-preview-wrap").classList.remove("hidden");
  });
  $("remove-image").addEventListener("click", resetImage);
  $("offer-form").addEventListener("submit", event => {
    event.preventDefault();
    const data = { name: $("product-name").value, oldPrice: $("old-price").value, currentPrice: $("current-price").value, coupon: $("coupon").value, details: $("offer-details").value, affiliate: activeAffiliateLink };
    try { renderOffer(data); }
    catch (error) { showToast(error.message || "Confira os dados da oferta."); }
  });
  $("copy-offer").addEventListener("click", () => { if (activeOfferText) copyText(activeOfferText, "Oferta copiada!"); });
  $("copy-affiliate").addEventListener("click", () => { if (activeAffiliateLink) copyText(activeAffiliateLink, "Link de afiliado copiado!"); });
  $("generate-qr").addEventListener("click", generateQr);
  $("download-qr").addEventListener("click", event => { if (!qrDataUrl) { event.preventDefault(); showToast("Aguarde a geração do QR Code."); } });

  $("batch-form").addEventListener("submit", event => {
    event.preventDefault();
    const urls = $("batch-urls").value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
    if (!urls.length) { $("batch-result").innerHTML = '<div class="empty-state">Adicione pelo menos um link para começar.</div>'; return; }
    const results = urls.map(url => convertAmazonUrl(url, getTag())); const converted = results.filter(item => item.ok);
    $("batch-result").innerHTML = `<div class="batch-summary"><strong>${urls.length}</strong> processados · <strong>${converted.length}</strong> convertidos · <strong>${urls.length - converted.length}</strong> inválidos</div>${results.map((item, index) => resultMarkup(item, `Link ${index + 1}`)).join("")}${converted.length ? '<div class="result-actions"><button id="copy-all" class="button button-secondary" type="button">Copiar todos os convertidos</button></div>' : ""}`;
    converted.forEach(addHistory);
    const copyAll = $("copy-all"); if (copyAll) copyAll.addEventListener("click", () => copyText(converted.map(item => item.affiliate).join("\n"), "Links copiados!"));
  });
  document.addEventListener("click", event => {
    const copyButton = event.target.closest("[data-copy]");
    if (copyButton) { try { copyText(decodeURIComponent(copyButton.dataset.copy), "Link copiado!"); } catch { showToast("Não foi possível ler o link."); } }
    const deleteButton = event.target.closest("[data-delete]");
    if (deleteButton) { saveHistory(readHistory().filter(item => item.id !== deleteButton.dataset.delete)); renderHistory(); showToast("Item removido do histórico."); }
  });
  $("clear-history").addEventListener("click", () => {
    if (!readHistory().length) { showToast("O histórico já está vazio."); return; }
    if (confirm("Deseja apagar todo o histórico deste navegador?")) { localStorage.removeItem(KEYS.history); renderHistory(); showToast("Histórico apagado."); }
  });
  $("theme-toggle").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

  const savedTheme = localStorage.getItem(KEYS.theme) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  setTheme(savedTheme); updateSettingsUI(); renderHistory();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./service-worker.js").catch(() => {}));
  }
  window.NLink = Object.freeze({ convertAmazonUrl, extractAsin, parseBRL, formatBRL, buildOfferText });
})();
