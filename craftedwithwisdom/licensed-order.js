/* Licensed print order form — model list, pricing, materials.json filaments */
(function (global) {
    "use strict";

    var MODELS = [
        {
            id: "hm-small",
            label: "Horseman spinner — small (~50 g)",
            designer: "horseman3000",
            base: 5,
            bundle: "small",
            image: "images/models/horseman-spinner-small.webp",
            imageAlt: "Small horseman spinners with star-shaped heads in iridescent purple and blue filament",
            pickerClass: "model-thumb--hm-small"
        },
        {
            id: "hm-medium",
            label: "Horseman spinner — medium long-stick (~115 g)",
            designer: "horseman3000",
            base: 9,
            image: "images/models/horseman-spinner-medium.webp",
            imageAlt: "Taller horseman spinner on a long handle, iridescent silk filament",
            pickerClass: "model-thumb--hm-medium"
        },
        {
            id: "star-small",
            label: "Star spinner — small (~50 g)",
            designer: "horseman3000",
            base: 5,
            bundle: "small",
            image: "images/models/star-spinner-small.webp",
            imageAlt: "Articulated star spinner fidget in purple and blue silk filament"
        },
        {
            id: "toddy-catalog",
            label: "Toddy\u2019s Trinkets \u2014 catalog model (listed price from $8)",
            designer: "Toddy\u2019s Trinkets",
            base: 8,
            needsUrl: true,
            image: "images/models/toddys-catalog-example.webp",
            imageAlt: "Example Toddy\u2019s Trinkets print: multicolor turkey figurine"
        },
        {
            id: "hm-catalog",
            label: "horseman3000 \u2014 catalog model (listed price from $8)",
            designer: "horseman3000",
            base: 8,
            needsUrl: true,
            image: "images/models/horseman-catalog-example.webp",
            imageAlt: "Example horseman3000 prints: iridescent dragon-scale planters"
        }
    ];

    var SUPPORTS_FEE = 3;
    var SOURCE_PAGE = "wisdomfamily.org/craftedwithwisdom/licensed-order.html";
    var materialsItems = null;
    var preprintStockRows = null;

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
        var supports = document.getElementById("order-supports").checked;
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
        }
        if (fil.preprintStock) {
            lines.push(
                "Pre-printed stock: up to " + fil.preprintStock + " ready in this color (first come, first served)"
            );
        }
        lines.push(
            "Filament: " + fil.material + " — " + fil.color,
            "Quantity: " + qty,
            "Support removal: " + (supports ? "yes (+$" + SUPPORTS_FEE + ")" : "no"),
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
            contact: contact
        };
    }

    function refreshPricing() {
        var model = selectedModel();
        var fil = selectedFilament();
        var qty = parseInt(document.getElementById("order-qty").value, 10) || 1;
        var supports = document.getElementById("order-supports").checked;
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

        MODELS.forEach(function (m, index) {
            var opt = document.createElement("option");
            opt.value = m.id;
            opt.textContent = m.label;
            sel.appendChild(opt);

            var id = "order-model-" + m.id;
            var label = document.createElement("label");
            label.className = "model-picker-card" + (m.pickerClass ? " " + m.pickerClass : "");
            label.setAttribute("for", id);

            var input = document.createElement("input");
            input.type = "radio";
            input.name = "order-model-choice";
            input.id = id;
            input.value = m.id;
            input.required = true;

            var figure = document.createElement("span");
            figure.className = "model-picker-figure";

            var img = document.createElement("img");
            img.src = m.image;
            img.alt = m.imageAlt || m.label;
            img.width = 320;
            img.height = 240;
            img.loading = "lazy";
            img.decoding = "async";

            var caption = document.createElement("span");
            caption.className = "model-picker-label";
            caption.textContent = m.label;

            figure.appendChild(img);
            label.appendChild(input);
            label.appendChild(figure);
            label.appendChild(caption);
            grid.appendChild(label);
        });
    }

    function syncModelFromPicker() {
        var id = selectedModelId();
        var sel = document.getElementById("order-model");
        if (sel && id) { sel.value = id; }
        refreshFilamentDropdown();
        toggleModelUrl();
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
        buildModelPicker();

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

        document.getElementById("order-copy-btn").addEventListener("click", function () {
            var summary = buildSummary();
            if (!summary) {
                setStatus("Choose a model and filament first.");
                return;
            }
            if (!summary.name || !summary.contact) {
                setStatus("Add your name and contact so Stardust can reply.");
                return;
            }
            if (summary.model.needsUrl && !document.getElementById("order-model-url").value.trim()) {
                setStatus("Paste the MakerWorld link for that catalog model.");
                return;
            }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(summary.text).then(function () {
                    setStatus("Order summary copied — paste into WhatsApp or email.");
                }).catch(function () {
                    setStatus("Could not copy automatically; use Email or WhatsApp buttons.");
                });
            } else {
                setStatus("Copy not supported here — use Email or WhatsApp buttons.");
            }
        });

        document.getElementById("order-email-btn").addEventListener("click", function (e) {
            var summary = buildSummary();
            if (!summary || !summary.name || !summary.contact) {
                e.preventDefault();
                setStatus("Fill in name, contact, model, and filament first.");
            }
        });

        populateFilaments();
    }

    global.LicensedOrder = {
        MODELS: MODELS,
        init: initLicensedOrderForm
    };
})(typeof window !== "undefined" ? window : this);