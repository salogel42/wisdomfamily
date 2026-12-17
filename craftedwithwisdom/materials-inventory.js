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

    function appendFilamentOptions(selectEl, items) {
        items.forEach(function (item) {
            var material = item.material;
            var color = item.color;
            var addon = filamentAddon(material);
            var opt = document.createElement("option");
            opt.value = material + "|" + color;
            opt.textContent = material + " — " + color + (addon ? " (+$" + addon + ")" : "");
            opt.setAttribute("data-material", material);
            opt.setAttribute("data-color", color);
            opt.setAttribute("data-addon", String(addon));
            selectEl.appendChild(opt);
        });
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
        appendFilamentOptions: appendFilamentOptions,
        renderInventoryTable: renderInventoryTable
    };
})(typeof window !== "undefined" ? window : this);