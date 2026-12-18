/* Licensed print order form — model list, pricing, materials.json filaments */
(function (global) {
    "use strict";

    var MODELS = [];
    var SUPPORTS_FEE = 3;
    var SOURCE_PAGE = "wisdomfamily.org/craftedwithwisdom/licensed-order.html";
    var materialsItems = null;
    var preprintStockRows = null;
    var orderLoggingConfig = { sheetsWebhookUrl: "" };
    var PREVIEW_CACHE_BUST = "?v=2";

    function supportsOfferedForModel(model) {
        return !!(model && !model.printInPlace);
    }

    function readSupportsChoice(model) {
        if (!supportsOfferedForModel(model)) {
            return false;
        }
        var el = document.getElementById("order-supports");
        return el ? el.checked : false;
    }

    function toggleSupportsWrap() {
        var model = selectedModel();
        var wrap = document.getElementById("order-supports-wrap");
        var cb = document.getElementById("order-supports");
        if (!wrap || !cb) { return; }
        var show = supportsOfferedForModel(model);
        wrap.hidden = !show;
        if (!show) {
            cb.checked = false;
        }
    }

    function smallSpinnerSubtotal(qty, unitBase, addon) {
        if (qty <= 0) { return 0; }
        if (qty === 1) { return unitBase + addon; }
        if (qty === 2) { return 8 + addon * 2; }
        if (qty === 3) { return 11 + addon * 3; }
        return 11 + addon * 3 + (qty - 3) * (unitBase + addon);
    }

    function computePrice(model, qty, addon, supports) {
        var subtotal;
        var detail;
        if (model.bundle === "small") {
            subtotal = smallSpinnerSubtotal(qty, model.base, addon);
            if (qty === 2) {
                detail = "2\u00d7 small bundle $8 + filament add-ons";
            } else if (qty === 3) {
                detail = "3\u00d7 small bundle $11 + filament add-ons";
            } else if (qty > 3) {
                detail = "3\u00d7 small bundle $11 + extra singles + filament add-ons";
            } else {
                detail = "$" + model.base + " each + filament add-on";
            }
        } else {
            subtotal = qty * (model.base + addon);
            detail = qty + "\u00d7 ($" + model.base + " + $" + addon + " filament)";
        }
        if (supports) {
            subtotal += SUPPORTS_FEE;
            detail += "; support removal +$" + SUPPORTS_FEE;
        }
        return { total: subtotal, detail: detail };
    }

    function formatMoney(n) {
        return "$" + n.toFixed(2).replace(/\.00$/, "");
    }

    function modelById(id) {
        for (var i = 0; i < MODELS.length; i++) {
            if (MODELS[i].id === id) { return MODELS[i]; }
        }
        return null;
    }

    function selectedModelId() {
        var checked = document.querySelector('input[name="order-model-choice"]:checked');
        if (checked) { return checked.value; }
        var sel = document.getElementById("order-model");
        return sel ? sel.value : "";
    }

    function selectedModel() {
        return modelById(selectedModelId());
    }

    function selectedFilament() {
        var sel = document.getElementById("order-filament");
        var opt = sel.options[sel.selectedIndex];
        if (!opt || !opt.value) { return null; }
        var preprint = opt.getAttribute("data-preprint-stock");
        return {
            material: opt.getAttribute("data-material"),
            color: opt.getAttribute("data-color"),
            addon: parseInt(opt.getAttribute("data-addon"), 10) || 0,
            preprintStock: preprint ? parseInt(preprint, 10) : 0
        };
    }

    function loadModels() {
        return fetch("models.json").then(function (res) {
            if (!res.ok) { throw new Error("HTTP " + res.status); }
            return res.json();
        }).then(function (data) {
            MODELS = data.items || [];
            return MODELS;
        });
    }

    function loadOrderLoggingConfig() {
        return fetch("order-logging.json").then(function (res) {
            if (!res.ok) { throw new Error("HTTP " + res.status); }
            return res.json();
        }).then(function (data) {
            orderLoggingConfig = {
                sheetsWebhookUrl: (data && data.sheetsWebhookUrl) ? String(data.sheetsWebhookUrl).trim() : ""
            };
            updateLoggingHint();
            return orderLoggingConfig;
        }).catch(function () {
            orderLoggingConfig = { sheetsWebhookUrl: "" };
            updateLoggingHint();
            return orderLoggingConfig;
        });
    }

    function updateLoggingHint() {
        var hint = document.getElementById("order-logging-hint");
        if (!hint) { return; }
        var base =
            "Log order copies the summary and can append a row to Stardust’s order spreadsheet when configured. " +
            "Email and WhatsApp open your apps with the text filled in. Stardust confirms stock and timing before printing.";
        if (!orderLoggingConfig.sheetsWebhookUrl) {
            hint.textContent =
                base + " Spreadsheet logging is off until a Google Sheets web app URL is set in order-logging.json (see print-shop-order-sheet-setup in Project docs).";
        } else {
            hint.textContent = base;
        }
    }

    function loadPreprintStock() {
        return fetch("preprint-stock.json").then(function (res) {
            if (!res.ok) { throw new Error("HTTP " + res.status); }
            return res.json();
        }).then(function (data) {
            return data.items || [];
        }).catch(function () {
            return [];
        });
    }

    function preprintStockMapForModel(modelId) {
        var map = {};
        if (!modelId || !preprintStockRows) { return map; }
        preprintStockRows.forEach(function (row) {
            if (row.model !== modelId || !row.count) { return; }
            var key = MaterialsInventory.filamentKey(row.material, row.color);
            map[key] = row.count;
        });
        return map;
    }

    function refreshFilamentDropdown() {
        if (!materialsItems) { return; }
        var sel = document.getElementById("order-filament");
        var model = selectedModel();
        var stockMap = preprintStockMapForModel(model ? model.id : "");
        MaterialsInventory.rebuildFilamentOptions(sel, materialsItems, {
            preprintStock: stockMap
        });
        var hint = document.getElementById("filament-stock-hint");
        if (hint) {
            if (model && model.id === "hm-small" && Object.keys(stockMap).length) {
                hint.hidden = false;
                hint.textContent = "Some filament choices show pre-printed small horseman spinners ready now; Stardust confirms before pickup.";
            } else {
                hint.hidden = true;
                hint.textContent = "";
            }
        }
    }

    function buildSummary() {
        var model = selectedModel();
        var fil = selectedFilament();
        var name = document.getElementById("order-name").value.trim();
        var contact = document.getElementById("order-contact").value.trim();
        var qty = parseInt(document.getElementById("order-qty").value, 10) || 1;
        var notes = document.getElementById("order-notes").value.trim();
        var supports = readSupportsChoice(model);
        var modelUrl = document.getElementById("order-model-url").value.trim();
        if (!model || !fil) { return null; }
        var price = computePrice(model, qty, fil.addon, supports);
        var lines = [
            "3D print order (licensed models)",
            "",
            "Name: " + name,
            "Contact: " + contact,
            "Fulfillment: pickup only (no delivery)",
            "Model: " + model.label,
            "Designer: " + model.designer
        ];
        if (model.needsUrl && modelUrl) {
            lines.push("MakerWorld link: " + modelUrl);
        } else if (model.makerworldUrl) {
            lines.push("MakerWorld listing: " + model.makerworldUrl);
            if (model.makerworldNote) {
                lines.push("Note: " + model.makerworldNote);
            }
        }
        if (fil.preprintStock) {
            lines.push(
                "Pre-printed stock: up to " + fil.preprintStock + " ready in this color (first come, first served)"
            );
        }
        lines.push(
            "Filament: " + fil.material + " — " + fil.color,
            "Quantity: " + qty
        );
        if (supportsOfferedForModel(model)) {
            lines.push(
                "Support removal: " + (supports ? "yes (+$" + SUPPORTS_FEE + ")" : "no")
            );
        }
        lines.push(
            "Estimated total: " + formatMoney(price.total) + " (" + price.detail + ")",
            "",
            "Notes: " + (notes || "(none)"),
            "",
            "— Sent from " + SOURCE_PAGE
        );
        return {
            text: lines.join("\n"),
            price: price,
            model: model,
            fil: fil,
            qty: qty,
            name: name,
            contact: contact,
            notes: notes,
            supports: supports,
            modelUrl: modelUrl
        };
    }

    function validateOrder(summary) {
        if (!summary) {
            return "Choose a model and filament first.";
        }
        if (!summary.name || !summary.contact) {
            return "Add your name and contact so Stardust can reply.";
        }
        if (summary.model.needsUrl && !summary.modelUrl) {
            return "Paste the MakerWorld link for that catalog model.";
        }
        return null;
    }

    function buildOrderPayload(summary) {
        var modelUrl = summary.modelUrl;
        if (!modelUrl && summary.model.makerworldUrl) {
            modelUrl = summary.model.makerworldUrl;
        }
        var preprintNote = "";
        if (summary.fil.preprintStock) {
            preprintNote =
                "up to " + summary.fil.preprintStock + " ready in this color (first come, first served)";
        }
        return {
            timestamp: new Date().toISOString(),
            name: summary.name,
            contact: summary.contact,
            model: summary.model.label,
            designer: summary.model.designer,
            filament: summary.fil.material + " \u2014 " + summary.fil.color,
            qty: summary.qty,
            total: formatMoney(summary.price.total),
            supports: summary.supports ? "yes" : "no",
            notes: summary.notes || "",
            modelUrl: modelUrl || "",
            fulfillment: "pickup only (no delivery)",
            preprintNote: preprintNote,
            sourcePage: SOURCE_PAGE
        };
    }

    function setSheetToast(msg, isError) {
        var el = document.getElementById("order-sheet-toast");
        if (!el) { return; }
        el.textContent = msg || "";
        el.classList.remove("order-sheet-toast--ok", "order-sheet-toast--err");
        if (!msg) { return; }
        el.classList.add(isError ? "order-sheet-toast--err" : "order-sheet-toast--ok");
    }

    function logOrderToSheet(payload) {
        var url = orderLoggingConfig.sheetsWebhookUrl;
        if (!url) {
            return Promise.resolve({ skipped: true });
        }
        return fetch(url, {
            method: "POST",
            body: JSON.stringify(payload)
        }).then(function (res) {
            return res.text().then(function (text) {
                var data;
                try {
                    data = text ? JSON.parse(text) : {};
                } catch (parseErr) {
                    data = {};
                }
                if (!res.ok || data.ok === false) {
                    throw new Error(data.error || "HTTP " + res.status);
                }
                return { ok: true };
            });
        });
    }

    function copyOrderSummary(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text);
        }
        return Promise.reject(new Error("clipboard unavailable"));
    }

    function runLogOrder() {
        var summary = buildSummary();
        var err = validateOrder(summary);
        if (err) {
            setStatus(err);
            setSheetToast("");
            return;
        }
        setSheetToast("");
        copyOrderSummary(summary.text).then(function () {
            setStatus("Order summary copied — email or WhatsApp if you like.");
        }).catch(function () {
            setStatus("Summary not copied — use Email or WhatsApp buttons.");
        });
        logOrderToSheet(buildOrderPayload(summary)).then(function (result) {
            if (result.skipped) { return; }
            setSheetToast("Order logged to spreadsheet.");
        }).catch(function (sheetErr) {
            setSheetToast(
                "Could not log to spreadsheet (" + (sheetErr.message || "network error") + "). Copy/email still work.",
                true
            );
        });
    }

    function refreshPricing() {
        var model = selectedModel();
        var fil = selectedFilament();
        var qty = parseInt(document.getElementById("order-qty").value, 10) || 1;
        var supports = readSupportsChoice(model);
        var totalEl = document.getElementById("order-total-display");
        var breakdownEl = document.getElementById("order-price-breakdown");
        if (!model || !fil) {
            totalEl.textContent = "Estimated total: —";
            breakdownEl.textContent = "Choose a model and filament to see the breakdown.";
            return;
        }
        var price = computePrice(model, qty, fil.addon, supports);
        totalEl.textContent = "Estimated total: " + formatMoney(price.total);
        var addonNote = fil.addon ? " (+$" + fil.addon + "/pc " + fil.material + ")" : " (no filament surcharge for PLA Basic)";
        var stockNote = fil.preprintStock
            ? " " + Math.min(fil.preprintStock, qty) + " may be ready from pre-printed stock (" + fil.preprintStock + " on hand) for pickup."
            : "";
        breakdownEl.textContent = price.detail + addonNote + stockNote;
    }

    function buildModelPicker() {
        var grid = document.getElementById("model-picker-grid");
        var sel = document.getElementById("order-model");
        if (!grid || !sel) { return; }

        grid.innerHTML = "";
        while (sel.options.length > 1) {
            sel.remove(1);
        }

        MODELS.forEach(function (m) {
            var opt = document.createElement("option");
            opt.value = m.id;
            opt.textContent = m.label;
            sel.appendChild(opt);

            var id = "order-model-" + m.id;
            var card = document.createElement("div");
            card.className = "model-picker-card";

            var input = document.createElement("input");
            input.type = "radio";
            input.name = "order-model-choice";
            input.id = id;
            input.value = m.id;
            input.required = true;

            var mwLink = document.createElement("a");
            mwLink.className = "model-picker-figure";
            mwLink.href = m.makerworldUrl || "#";
            mwLink.target = "_blank";
            mwLink.rel = "noopener noreferrer";
            mwLink.title = "Open on MakerWorld";
            mwLink.setAttribute("aria-label", m.label + " — open on MakerWorld");

            var img = document.createElement("img");
            img.src = m.image + PREVIEW_CACHE_BUST;
            img.alt = m.imageAlt || m.label;
            img.width = 320;
            img.height = 240;
            img.loading = "lazy";
            img.decoding = "async";

            var caption = document.createElement("label");
            caption.className = "model-picker-label";
            caption.setAttribute("for", id);
            caption.textContent = m.label;

            mwLink.appendChild(img);
            card.appendChild(input);
            card.appendChild(mwLink);
            card.appendChild(caption);
            grid.appendChild(card);
        });
    }

    function syncModelFromPicker() {
        var id = selectedModelId();
        var sel = document.getElementById("order-model");
        if (sel && id) { sel.value = id; }
        refreshFilamentDropdown();
        toggleModelUrl();
        toggleSupportsWrap();
        refreshPricing();
        updateMailLinks();
    }

    function populateFilaments() {
        var sel = document.getElementById("order-filament");
        Promise.all([
            MaterialsInventory.loadMaterials(),
            loadPreprintStock()
        ]).then(function (results) {
            materialsItems = results[0];
            preprintStockRows = results[1];
            MaterialsInventory.appendFilamentOptions(sel, materialsItems, {
                preprintStock: preprintStockMapForModel(selectedModelId())
            });
            refreshFilamentDropdown();
            refreshPricing();
        }).catch(function () {
            setStatus("Could not load filament list — refresh the page or see materials.html.");
        });
    }

    function toggleModelUrl() {
        var model = selectedModel();
        var wrap = document.getElementById("model-url-wrap");
        var urlInput = document.getElementById("order-model-url");
        if (model && model.needsUrl) {
            wrap.hidden = false;
            urlInput.required = true;
        } else {
            wrap.hidden = true;
            urlInput.required = false;
            urlInput.value = "";
        }
    }

    function setStatus(msg) {
        var el = document.getElementById("order-status");
        if (el) { el.textContent = msg || ""; }
    }

    function updateMailLinks() {
        var summary = buildSummary();
        var emailBtn = document.getElementById("order-email-btn");
        var waBtn = document.getElementById("order-whatsapp-btn");
        if (!summary || !summary.name || !summary.contact) {
            emailBtn.setAttribute("href", "#");
            emailBtn.setAttribute("aria-disabled", "true");
            waBtn.setAttribute("href", "#");
            return;
        }
        var subject = encodeURIComponent("3D print order — licensed model");
        var body = encodeURIComponent(summary.text);
        emailBtn.setAttribute("href", "mailto:?subject=" + subject + "&body=" + body);
        emailBtn.removeAttribute("aria-disabled");
        waBtn.setAttribute(
            "href",
            "https://wa.me/?text=" + encodeURIComponent(summary.text)
        );
    }

    function initLicensedOrderForm() {
        loadOrderLoggingConfig();
        loadModels().then(function () {
            buildModelPicker();
            toggleSupportsWrap();

            document.getElementById("model-picker-grid").addEventListener("change", function (e) {
                if (e.target && e.target.name === "order-model-choice") {
                    syncModelFromPicker();
                }
            });

            document.getElementById("order-filament").addEventListener("change", function () {
                refreshPricing();
                updateMailLinks();
            });
            ["order-qty", "order-name", "order-contact", "order-notes", "order-model-url"].forEach(function (id) {
                document.getElementById(id).addEventListener("input", function () {
                    refreshPricing();
                    updateMailLinks();
                });
            });
            document.getElementById("order-supports").addEventListener("change", function () {
                refreshPricing();
                updateMailLinks();
            });

            document.getElementById("order-log-btn").addEventListener("click", runLogOrder);

            document.getElementById("order-email-btn").addEventListener("click", function (e) {
                var summary = buildSummary();
                if (!summary || !summary.name || !summary.contact) {
                    e.preventDefault();
                    setStatus("Fill in name, contact, model, and filament first.");
                }
            });

            populateFilaments();
        }).catch(function () {
            setStatus("Could not load model list — refresh the page.");
        });
    }

    global.LicensedOrder = {
        get MODELS() { return MODELS; },
        loadModels: loadModels,
        init: initLicensedOrderForm
    };
})(typeof window !== "undefined" ? window : this);