import {
  vectorPanel,
  createSvgCanvas,
  serializeSvg,
  vectorPdf,
  svgPng,
  assertWgs84GeoJSON,
} from "../components/MapExport/vectorExport";
import { earthEngineFetch } from "../API/earthEngineFetch.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EARTH_ENGINE_BASE_URL as API } from "../API/earthEngine";
import {
  renderPanel,
  pdfFromCanvas,
  prepareHotspotFeatures,
} from "../components/MapExport/mapExport";
import LoadingSkeleton from "../components/Common/LoadingSkeleton";

const YEARS = [2000, 2005, 2010, 2015, 2020, 2023];
const classification = ["Water", "Barren Land", "Vegetation", "Mining"].map(
  (label, i) => ({
    label,
    color: ["#0064C8", "#B4B4B4", "#006400", "#D7191C"][i],
  }),
);
const changeColors = [
  "#1f78b4",
  "#a6cee3",
  "#6baed6",
  "#08519c",
  "#e6ab02",
  "#d2b48c",
  "#e6c56e",
  "#a6611a",
  "#74c476",
  "#d95f02",
  "#008000",
  "#e31a1c",
  "#6a51a3",
  "#fd8d3c",
  "#31a354",
  "#ff0000",
];
const classes = ["Water", "Barren", "Vegetation", "Mining"];
const changeLegend = changeColors.map((color, i) => ({
  color,
  label: `${classes[Math.floor(i / 4)]} → ${classes[i % 4]}`,
}));
async function get(path) {
  let response;
  try {
    response = await earthEngineFetch(API + path, {
      signal: AbortSignal.timeout(180000),
    });
  } catch (error) {
    if (error.name === "TimeoutError")
      throw Error("The map request timed out. Try raster mode or retry later.");
    throw error;
  }
  const body = await response.json();
  if (!response.ok) throw Error(body.detail || "Unable to load analysis.");
  return body;
}
function draw(
  canvas,
  panels,
  title,
  mine,
  type,
  legend,
  accuracy,
  mode,
  sourceCrs,
) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    k = w / 1920;
  c.fillStyle = "white";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#17202a";
  c.textAlign = "center";
  let fontSize = 36 * k;
  c.font = `bold ${fontSize}px Arial`;
  while (c.measureText(title).width > w - 100 * k && fontSize > 18 * k) {
    fontSize -= k;
    c.font = `bold ${fontSize}px Arial`;
  }
  c.fillText(title, w / 2, 58 * k, w - 100 * k);
  const left = 35 * k,
    top = 105 * k,
    areaW = 1455 * k,
    areaH = 860 * k,
    gap = 16 * k,
    multi = panels.length === 6,
    pw = multi ? (areaW - 2 * gap) / 3 : areaW,
    ph = multi ? (areaH - gap) / 2 : areaH;
  panels.forEach((p, i) => {
    const x = left + (multi ? (i % 3) * (pw + gap) : 0),
      y = top + (multi ? Math.floor(i / 3) * (ph + gap) : 0);
    c.drawImage(p.canvas, x, y, pw, ph);
    const label = String(multi ? YEARS[i] : "2000–2023");
    c.font = `bold ${20 * k}px Arial`;
    c.fillStyle = "#111";
    c.textAlign = "center";
    c.fillText(label, x + pw / 2, y + ph - 5 * k);
  });
  // Ground scale at the centre latitude of the individual map panel.
  const p = panels[0],
    len = 5000 / p.metersPerPixel;
  if (!Number.isFinite(len) || len > pw - 20 * k)
    throw new Error("A 5 km scale bar cannot fit at the current map scale.");
  const sx = left + areaW / 2 - len / 2,
    sy = top + areaH + 18 * k;
  c.strokeStyle = "#17202a";
  c.lineWidth = 1 * k;
  c.fillStyle = "#17202a";
  c.fillRect(sx, sy, len / 2, 10 * k);
  c.fillStyle = "white";
  c.fillRect(sx + len / 2, sy, len / 2, 10 * k);
  c.strokeRect(sx, sy, len, 10 * k);
  c.fillStyle = "#17202a";
  c.font = `${19 * k}px Arial`;
  c.textAlign = "center";
  c.fillText("0 km", sx, sy + 33 * k);
  c.fillText("2.5 km", sx + len / 2, sy + 33 * k);
  c.fillText("5 km", sx + len, sy + 33 * k);
  const x = 1525 * k;
  c.textAlign = "left";
  c.fillStyle = "#17202a";
  c.font = `bold ${25 * k}px Arial`;
  c.fillText(mode === "vector" ? "GRID N" : "N", x + 10 * k, top + 15 * k);
  c.beginPath();
  c.moveTo(x + 46 * k, top + 25 * k);
  c.lineTo(x + 25 * k, top + 75 * k);
  c.lineTo(x + 46 * k, top + 65 * k);
  c.lineTo(x + 67 * k, top + 75 * k);
  c.closePath();
  c.fill();
  let y = top + 140 * k;
  const legendTop = y - 35 * k;
  c.font = `bold ${27 * k}px Arial`;
  c.fillText("Legend", x, y);
  y += 18 * k;
  const rowHeight = (type === "change" ? 30 : type === "hotspot" ? 47 : 50) * k;
  c.font = `${type === "change" ? 19 * k : 21 * k}px Arial`;
  for (const item of legend) {
    c.fillStyle = item.color;
    c.fillRect(x, y, 24 * k, 24 * k);
    c.fillStyle = "#202a33";
    c.fillText(item.label, x + 34 * k, y + 20 * k);
    y += rowHeight;
  }
  c.strokeStyle = "#8c969f";
  c.lineWidth = 1 * k;
  c.strokeRect(x - 12 * k, legendTop, 355 * k, y - legendTop - 4 * k);
  y += 28 * k;
  c.font = `bold ${20 * k}px Arial`;
  c.fillText("Coordinate Reference", x, y);
  c.font = `${17 * k}px Arial`;
  c.fillText(
    mode === "vector"
      ? "WGS 84 / UTM Zone 35S (EPSG:32735)"
      : "WGS 84 / Web Mercator (EPSG:3857)",
    x,
    y + 23 * k,
  );
  y += 75 * k;
  c.font = `bold ${20 * k}px Arial`;
  c.fillText("Data and processing", x, y);
  c.font = `${17 * k}px Arial`;
  const description =
    type === "classification"
      ? [
          "Landsat imagery; Google Earth Engine",
          "Random Forest supervised classification",
          //   "Project training and validation samples",
        ]
      : type === "hotspot"
        ? [
            "Landsat classification; Google Earth Engine",
            "Getis–Ord Gi* analysis",
          ]
        : [
            "Landsat classification; Google Earth Engine",
            "Post-classification change detection",
          ];
  //   if (mode === "vector")
  //     description.push(`Analysis CRS: ${sourceCrs || "unavailable"}`);
  //   description.forEach((line, i) =>
  //     c.fillText(line, x, y + (i + 1) * 26 * k, 365 * k),
  //   );
  y += (description.length + 1) * 26 * k;
  if (type === "classification") {
    y += 24 * k;
    c.fillStyle = "#17202a";
    c.textAlign = "left";
    c.font = `bold ${20 * k}px Arial`;
    c.fillText("Model validation by year", x, y);
    y += 15 * k;
    const tableWidth = 355 * k,
      rowHeight = 27 * k,
      columns = [x + 55 * k, x + 177 * k, x + 296 * k];
    c.fillStyle = "#eef1f3";
    c.fillRect(x - 8 * k, y, tableWidth, rowHeight);
    c.font = `bold ${16 * k}px Arial`;
    c.fillStyle = "#17202a";
    c.textAlign = "center";
    ["Year", "Overall accuracy", "Kappa"].forEach((text, i) =>
      c.fillText(text, columns[i], y + 19 * k),
    );
    c.strokeStyle = "#31728b";
    c.lineWidth = 2 * k;
    c.beginPath();
    c.moveTo(x - 8 * k, y + rowHeight);
    c.lineTo(x - 8 * k + tableWidth, y + rowHeight);
    c.stroke();
    y += rowHeight;
    c.font = `${16 * k}px Arial`;
    for (const [i, row] of (accuracy || []).entries()) {
      if (i % 2 === 1) {
        c.fillStyle = "#eff1f2";
        c.fillRect(x - 8 * k, y, tableWidth, rowHeight);
      }
      c.fillStyle = "#17202a";
      const oa = Number.isFinite(row.overall)
          ? `${row.overall.toFixed(2)}%`
          : "Unavailable",
        kap = Number.isFinite(row.kappa) ? row.kappa.toFixed(2) : "Unavailable";
      [String(row.year), oa, kap].forEach((text, j) =>
        c.fillText(text, columns[j], y + 19 * k),
      );
      y += rowHeight;
    }
    c.textAlign = "left";
  }
}
export default function MapExport() {
  const [type, setType] = useState("classification"),
    [mode, setMode] = useState("vector"),
    [mines, setMines] = useState([]),
    [mineId, setMineId] = useState(""),
    [resolution, setResolution] = useState(1920),
    [title, setTitle] = useState(""),
    [result, setResult] = useState(null),
    [loading, setLoading] = useState(false),
    [exporting, setExporting] = useState(false),
    [error, setError] = useState("");
  const canvas = useRef(null),
    svgPreview = useRef(null),
    svgDocument = useRef(null);
  const mine = mines.find((m) => m.mine_id === mineId);
  useEffect(() => {
    get("/api/mining/hotspot-analysis")
      .then((d) => {
        setMines(d.mines);
        setMineId(d.mines[0]?.mine_id || "");
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (mine)
      setTitle(
        `${mine.name.toUpperCase()} Mine — ${type === "classification" ? "Supervised Land Cover Classification" : type === "hotspot" ? "Hotspot Analysis" : "Overall Land Cover Change Detection"} (2000–2023)`,
      );
  }, [mineId, type, mines]);
  useEffect(() => {
    setResult(null);
  }, [mineId, type, resolution, mode]);
  useLayoutEffect(() => {
    if (!result) return;
    if (mode === "vector" && svgPreview.current) {
      const output = createSvgCanvas(resolution, (resolution * 9) / 16);
      draw(
        output,
        result.panels,
        title,
        mine,
        type,
        result.legend,
        result.accuracy,
        mode,
        result.sourceCrs,
      );
      svgDocument.current = output.svg;
      const preview = output.svg.cloneNode(true);
      preview.style.width = "100%";
      preview.style.height = "auto";
      svgPreview.current.replaceChildren(preview);
    } else if (canvas.current) {
      draw(
        canvas.current,
        result.panels,
        title,
        mine,
        type,
        result.legend,
        result.accuracy,
        mode,
        result.sourceCrs,
      );
    }
  }, [result, title, mine, type, mode, resolution]);
  const generate = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      if (!mine) throw Error("Select a mine.");
      const session = localStorage.getItem("ee_session_id");
      let legend,
        layers,
        accuracy = [],
        sourceCrs = [];
      if (type === "hotspot") {
        const d = await get("/api/mining/hotspot-analysis");
        assertWgs84GeoJSON(d.hotspot_results);
        if (mode === "vector")
          sourceCrs.push(d.metadata?.grid_crs || "unavailable");
        if (!Array.isArray(d.hotspot_results?.features))
          throw Error("Precomputed hotspot fishnet data is missing.");
        legend = d.legends.hotspot;
        layers = YEARS.map((year) => {
          const features = d.hotspot_results.features.filter(
            (f) =>
              f.properties.year === year &&
              String(f.properties.mine_id) === mineId,
          );
          if (!features.length)
            throw Error(`Hotspot fishnet data is missing for ${year}.`);
          return {
            features: prepareHotspotFeatures(
              features,
              d.metadata?.minimum_valid_coverage ?? 0.8,
            ),
          };
        });
      } else {
        if (!session) throw Error("Connect to Google Earth Engine first.");
        if (type === "classification") {
          legend = classification;
          if (mode === "vector") {
            layers = YEARS.map(() => ({}));
          } else {
            const results = await Promise.all(
              YEARS.map((year) =>
                get(
                  `/api/mining/saved-classification?year=${year}&session_id=${encodeURIComponent(session)}`,
                ),
              ),
            );
            accuracy = results.map((d, i) => {
              const row = d.statistics?.find(
                (r) => String(r.mine_id) === mineId,
              );
              return {
                year: YEARS[i],
                overall: row?.overall_accuracy_percent,
                kappa: row?.kappa,
              };
            });
            layers = results.map((d, i) => {
              if (!d.tile_url)
                throw Error(
                  `Classification layer unavailable for ${YEARS[i]}.`,
                );
              return { tile: d.tile_url };
            });
          }
        } else {
          legend = changeLegend;
          if (mode === "vector") {
            layers = [{}];
          } else {
            const d = await get(
              `/api/mining/change-detection?start_year=2000&end_year=2023&session_id=${encodeURIComponent(session)}`,
            );
            if (!d.layers?.transitions)
              throw Error("Change detection layer is unavailable.");
            layers = [{ tile: d.layers.transitions }];
          }
        }
      }
      const k = resolution / 1920,
        pw = Math.round((layers.length === 6 ? (1455 - 32) / 3 : 1455) * k),
        ph = Math.round((layers.length === 6 ? (860 - 16) / 2 : 860) * k);
      const panels = [];
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        if (mode === "vector") {
          let features = layer.features;
          if (type !== "hotspot") {
            const query = `/api/mining/map-export/vectors?mine_id=${encodeURIComponent(mineId)}&analysis=${type === "change" ? "change" : "classification"}&session_id=${encodeURIComponent(session)}${type === "classification" ? `&year=${YEARS[i]}` : ""}`;
            const vector = await get(query);
            assertWgs84GeoJSON(vector.geojson);
            features = vector.geojson?.features;
            sourceCrs.push(vector.projection?.crs || "unavailable");
            if (type === "classification")
              accuracy.push({
                year: YEARS[i],
                overall: vector.statistics?.overall_accuracy_percent,
                kappa: vector.statistics?.kappa,
              });
            console.info("Vector export", {
              year: YEARS[i],
              cache: vector.cache,
              polygons: vector.polygon_count,
              bytes: vector.response_bytes,
              seconds: vector.processing_seconds,
            });
          }
          panels.push(
            vectorPanel({
              geometry: mine.geometry,
              features,
              width: pw,
              height: ph,
              type,
            }),
          );
        } else
          panels.push(
            await renderPanel({
              geometry: mine.geometry,
              ...layer,
              width: pw,
              height: ph,
            }),
          );
      }
      if (5000 / panels[0].metersPerPixel > pw - 20 * k)
        throw Error(
          "A geographically accurate 5 km scale bar cannot fit in an individual map panel.",
        );
      setResult({
        panels,
        legend,
        accuracy,
        sourceCrs: [...new Set(sourceCrs)].join(", "),
      });
    } catch (e) {
      setError(
        `Unable to generate map: ${e.message}${mode === "vector" ? " You can select Raster — Standard and try again." : ""}`,
      );
    } finally {
      setLoading(false);
    }
  };
  const download = async (format) => {
    setExporting(true);
    setError("");
    try {
      const name = `${mine.name.replace(/[^a-z0-9]+/gi, "_")}_${type}_2000-2023_${resolution}x${(resolution * 9) / 16}`;
      const blob =
        mode === "vector"
          ? format === "svg"
            ? new Blob([serializeSvg(svgDocument.current)], {
                type: "image/svg+xml",
              })
            : format === "pdf"
              ? await vectorPdf(
                  svgDocument.current,
                  resolution,
                  (resolution * 9) / 16,
                )
              : await svgPng(
                  svgDocument.current,
                  resolution,
                  (resolution * 9) / 16,
                )
          : format === "pdf"
            ? pdfFromCanvas(canvas.current)
            : await new Promise((resolve, reject) =>
                canvas.current.toBlob(
                  (value) =>
                    value
                      ? resolve(value)
                      : reject(new Error("PNG generation failed")),
                  "image/png",
                ),
              );
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = `${name}.${format}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(`Export failed: ${e.message}`);
    } finally {
      setExporting(false);
    }
  };
  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-wrap gap-4">
        {[
          [
            "Analysis type",
            type,
            setType,
            [
              ["classification", "Supervised Classification"],
              ["hotspot", "Hotspot Analysis"],
              ["change", "Change Detection"],
            ],
          ],
          [
            "Rendering mode",
            mode,
            setMode,
            [
              ["vector", "Vector — Publication Quality"],
              ["raster", "Raster — Standard"],
            ],
          ],
          ["Mine", mineId, setMineId, mines.map((m) => [m.mine_id, m.name])],
          [
            "Export resolution",
            resolution,
            (v) => setResolution(Number(v)),
            [
              [1920, "Full HD — 1920 × 1080"],
              [3840, "4K — 3840 × 2160"],
            ],
          ],
        ].map(([label, value, setter, options]) => (
          <label key={label} className="text-sm font-medium">
            {label}
            <select
              className="block border rounded p-2 bg-white"
              value={value}
              disabled={loading || exporting}
              onChange={(e) => setter(e.target.value)}
            >
              {options.map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <label className="block text-sm font-medium">
        Map title
        <input
          className="block w-full border rounded p-2 mt-1"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <div className="flex gap-3">
        <button
          onClick={generate}
          disabled={loading || exporting || !mine}
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {loading ? "Generating…" : "Generate map"}
        </button>
        <button
          onClick={() => download("svg")}
          disabled={!result || loading || exporting || mode !== "vector"}
          className="border rounded px-4 py-2 disabled:opacity-40"
        >
          Download SVG
        </button>
        <button
          onClick={() => download("png")}
          disabled={!result || loading || exporting}
          className="border rounded px-4 py-2 disabled:opacity-40"
        >
          Download PNG
        </button>
        <button
          onClick={() => download("pdf")}
          disabled={!result || loading || exporting}
          className="border rounded px-4 py-2 disabled:opacity-40"
        >
          Download PDF
        </button>
      </div>
      {exporting && <p role="status">Preparing download…</p>}
      {error && (
        <p role="alert" className="bg-red-50 text-red-700 p-3 rounded">
          {error}
        </p>
      )}
      {loading && (
        <LoadingSkeleton
          text="Loading and rendering map panels…"
          className="aspect-video"
        />
      )}
      {result && !loading && mode === "vector" && (
        <div
          ref={svgPreview}
          className="w-full aspect-video border bg-white"
          aria-label="Vector map export preview"
        />
      )}
      {result && !loading && mode === "raster" && (
        <canvas
          ref={canvas}
          width={resolution}
          height={(resolution * 9) / 16}
          className="w-full aspect-video border bg-white"
          aria-label="Map export preview"
        />
      )}
      {!result && !loading && (
        <p className="text-gray-600">
          Select your options and generate a preview.
        </p>
      )}
    </div>
  );
}
