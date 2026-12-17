/* Inventory data lives in materials.json — edit that file when stock changes. */
(function (global) {
    "use strict";

    function filamentAddon(material) {
        if (material.indexOf("PLA Basic") === 0) { return 0; }
        if (material.indexOf("PLA Matte") === 0) { return 1; }
        if (material.indexOf("PLA Silk+") === 0) { return 2; }
        if (material.indexOf("PLA Glow") === 0) { return 2; }
        if (material.indexOf("PETG Translucent") === 0) { return 1; }
        return 2;
    }

    function loadMaterials() {
        return fetch("materials.json").then(function (res) {
            if (!res.ok) { throw new Error("HTTP " + res.status); }
            return res.json();
        });
    }

    function filamentKey(material, color) {
        return material + "|" + color;
    }

    function appendFilamentOptions(selectEl, items, config) {
        config = config || {};
        var preprintStock = config.preprintStock || {};
        items.forEach(function (item) {
            var material = item.material;
            var color = item.color;
            var addon = filamentAddon(material);
            var key = filamentKey(material, color);
            var stockCount = preprintStock[key];
            var label = material + " — " + color + (addon ? " (+$" + addon + ")" : "");
            if (stockCount > 0) {
                label += " — In stock (" + stockCount + ")";
            }
            var opt = document.createElement("option");
            opt.value = key;
            opt.textContent = label;
            opt.setAttribute("data-material", material);
            opt.setAttribute("data-color", color);
            opt.setAttribute("data-addon", String(addon));
            if (stockCount > 0) {
                opt.setAttribute("data-preprint-stock", String(stockCount));
            }
            selectEl.appendChild(opt);
        });
    }

    function rebuildFilamentOptions(selectEl, items, config) {
        var keepValue = selectEl.value;
        while (selectEl.options.length > 1) {
            selectEl.remove(1);
        }
        appendFilamentOptions(selectEl, items, config);
        if (keepValue) {
            selectEl.value = keepValue;
            if (selectEl.value !== keepValue) {
                selectEl.selectedIndex = 0;
            }
        }
    }

    function renderInventoryTable(tbodyEl, items) {
        tbodyEl.textContent = "";
        items.forEach(function (item) {
            var tr = document.createElement("tr");

            function tdText(text) {
                var td = document.createElement("td");
                td.textContent = text;
                return td;
            }

            tr.appendChild(tdText(item.material));
            tr.appendChild(tdText(item.color));

            var previewTd = document.createElement("td");
            previewTd.className = "filament-preview-cell";
            var wrap = document.createElement("div");
            wrap.className = "filament-preview";
            if (item.image) {
                var img = document.createElement("img");
                img.src = item.image;
                img.width = 48;
                img.height = 48;
                img.alt = item.imageAlt || "";
                wrap.appendChild(img);
            }
            if (item.link) {
                var a = document.createElement("a");
                a.href = item.link;
                a.target = "_blank";
                a.rel = "noopener noreferrer";
                a.textContent = item.linkText || "Product link";
                wrap.appendChild(a);
            }
            previewTd.appendChild(wrap);
            tr.appendChild(previewTd);
            tr.appendChild(tdText(item.notes || ""));

            tbodyEl.appendChild(tr);
        });
    }

    global.MaterialsInventory = {
        loadMaterials: loadMaterials,
        filamentAddon: filamentAddon,
        filamentKey: filamentKey,
        appendFilamentOptions: appendFilamentOptions,
        rebuildFilamentOptions: rebuildFilamentOptions,
        renderInventoryTable: renderInventoryTable
    };
})(typeof window !== "undefined" ? window : this);