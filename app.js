
const countrySelect = document.getElementById("countrySelect");
const loadButton = document.getElementById("loadButton");
const status = document.getElementById("status");
const countryName = document.getElementById("countryName");
const gdpValue = document.getElementById("gdpValue");
const gdpYear = document.getElementById("gdpYear");

const indicators = {
  GDP: {
    code: "NY.GDP.MKTP.CD",
    label: "GDP (current US$)"
  },
  Inflation: {
    code: "FP.CPI.TOTL.ZG",
    label: "Inflation (annual %)"
  },
  Unemployment: {
    code: "SL.UEM.TOTL.ZS",
    label: "Unemployment (%)"
  },
  Population: {
    code: "SP.POP.TOTL",
    label: "Population"
  },
  Exports: {
    code: "NE.EXP.GNFS.CD",
    label: "Exports (current US$)"
  },
  Imports: {
    code: "NE.IMP.GNFS.CD",
    label: "Imports (current US$)"
  }
};

// Add an economic indicator selector.
const indicatorSelect = document.createElement("select");
indicatorSelect.id = "indicatorSelect";
indicatorSelect.setAttribute("aria-label", "Economic indicator");

for (const [key, item] of Object.entries(indicators)) {
  const option = document.createElement("option");
  option.value = key;
  option.textContent = item.label;
  indicatorSelect.appendChild(option);
}

countrySelect.insertAdjacentElement("beforebegin", indicatorSelect);

const countryLabel = document.querySelector('label[for="countrySelect"]');
if (countryLabel) {
  countryLabel.textContent = "Choose a country";
}

const metricLabel = document.querySelector(".data-card p");
if (metricLabel) {
  metricLabel.textContent = indicators.GDP.label;
}

function formatValue(value, key) {
  if (key === "Inflation" || key === "Unemployment") {
    return Number(value).toFixed(2) + "%";
  }

  if (key === "Population") {
    return new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 0
    }).format(value);
  }

  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2
  }).format(value) + " USD";
}

async function loadCountries() {
  status.textContent = "Loading countries from World Bank...";

  try {
    const response = await fetch(
      "https://api.worldbank.org/v2/country?format=json&per_page=400"
    );

    if (!response.ok) throw new Error("Country list unavailable");

    const result = await response.json();
    const countries = result[1];

    if (!Array.isArray(countries)) {
      throw new Error("Invalid country list");
    }

    const usableCountries = countries
      .filter(country => country.region?.id !== "NA")
      .sort((a, b) => a.name.localeCompare(b.name));

    countrySelect.replaceChildren();

    for (const country of usableCountries) {
      const option = document.createElement("option");
      option.value = country.id;
      option.textContent = country.name;
      countrySelect.appendChild(option);
    }

    countrySelect.value = "IND";
    status.textContent =
      `${usableCountries.length} countries and economies loaded.`;

    await loadEconomicData();
  } catch (error) {
    console.error(error);
    status.textContent =
      "Could not load countries. Check your internet and refresh.";
  }
}

async function loadEconomicData() {
  const code = countrySelect.value;
  const key = indicatorSelect.value;
  const indicator = indicators[key];

  if (!code || !indicator) return;

  const selectedCountry =
    countrySelect.options[countrySelect.selectedIndex]?.text || code;

  countryName.textContent = selectedCountry;
  gdpValue.textContent = "--";
  gdpYear.textContent = "--";

  if (metricLabel) metricLabel.textContent = indicator.label;

  status.textContent = "Loading economic data...";
  loadButton.disabled = true;

  try {
    const url =
      `https://api.worldbank.org/v2/country/${code}/indicator/${indicator.code}?format=json&per_page=30`;

    const response = await fetch(url);
    if (!response.ok) throw new Error("Data request failed");

    const result = await response.json();
    const records = result[1];

    const latest = Array.isArray(records)
      ? records.find(record => record.value !== null)
      : null;

    if (!latest) {
      status.textContent =
        `No available ${indicator.label} data for ${selectedCountry}.`;
      return;
    }

    gdpValue.textContent = formatValue(latest.value, key);
    gdpYear.textContent = latest.date;
    status.textContent =
      `Data loaded. Latest available year: ${latest.date}.`;
  } catch (error) {
    console.error(error);
    status.textContent =
      "Unable to load data. Check your internet connection and retry.";
  } finally {
    loadButton.disabled = false;
  }
}

loadButton.addEventListener("click", loadEconomicData);
countrySelect.addEventListener("change", loadEconomicData);
indicatorSelect.addEventListener("change", loadEconomicData);



// Country Comparison: use the existing HTML section.
async function loadComparisonCountries() {
  const first = document.getElementById("countryOne");
  const second = document.getElementById("countryTwo");
  const output = document.getElementById("comparisonResults");

  if (!first || !second || !output) {
    console.error("Compare Economies HTML elements not found.");
    return;
  }

  first.innerHTML = '<option value="">Loading countries...</option>';
  second.innerHTML = '<option value="">Loading countries...</option>';

  try {
    const response = await fetch(
      "https://api.worldbank.org/v2/country?format=json&per_page=400"
    );
    if (!response.ok) throw new Error("Country list request failed");

    const result = await response.json();
    const countries = (result[1] || [])
      .filter(c => c.region && c.region.value !== "Aggregates")
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const select of [first, second]) {
      select.replaceChildren();
      for (const country of countries) {
        const option = document.createElement("option");
        option.value = country.id;
        option.textContent = country.name;
        select.appendChild(option);
      }
    }

    first.value = "IND";
    second.value = "USA";
    output.textContent = "Choose two countries and press Compare Countries.";
  } catch (error) {
    console.error("Comparison country loading failed:", error);
    output.textContent = "Could not load countries. Check your internet and refresh.";
  }
}

async function compareEconomies() {
  const first = document.getElementById("countryOne");
  const second = document.getElementById("countryTwo");
  const output = document.getElementById("comparisonResults");
  const canvas = document.getElementById("gdpComparisonChart");

  if (!first.value || !second.value) {
    output.textContent = "Please select both countries.";
    return;
  }

  if (first.value === second.value) {
    output.textContent = "Please choose two different countries.";
    return;
  }

  output.textContent = "Loading GDP data...";

  try {
    const results = await Promise.all([first, second].map(async select => {
      const response = await fetch(
        `https://api.worldbank.org/v2/country/${select.value}/indicator/NY.GDP.MKTP.CD?format=json&per_page=30`
      );
      if (!response.ok) throw new Error("GDP request failed");

      const data = await response.json();
      const latest = (data[1] || []).find(item => item.value !== null);

      return {
        name: select.options[select.selectedIndex].text,
        value: latest?.value ?? null,
        year: latest?.date ?? ""
      };
    }));

    output.replaceChildren();

    for (const country of results) {
      const card = document.createElement("article");
      const title = document.createElement("h3");
      const detail = document.createElement("p");

      title.textContent = country.name;
      detail.textContent = country.value == null
        ? "GDP data unavailable"
        : `GDP: $${Number(country.value).toLocaleString("en-US")} (${country.year})`;

      card.append(title, detail);
      output.appendChild(card);
    }

    if (canvas && typeof Chart !== "undefined") {
      const existing = Chart.getChart(canvas);
      if (existing) existing.destroy();

      const chartData = results.filter(country => country.value !== null);

      new Chart(canvas, {
        type: "bar",
        data: {
          labels: chartData.map(country => `${country.name} (${country.year})`),
          datasets: [{
            label: "GDP (trillion US dollars)",
            data: chartData.map(country => country.value / 1e12),
            backgroundColor: ["#38bdf8", "#f59e0b"],
            borderWidth: 0,
            borderRadius: 5
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: context => "$" + context.raw.toFixed(3) + " trillion"
              }
            }
          },
          scales: {
            x: {
              beginAtZero: true,
              title: { display: true, text: "GDP (trillion US dollars)" }
            },
            y: {
              ticks: { autoSkip: false }
            }
          }
        }
      });

      canvas.parentElement.style.height = "240px";
    }
  } catch (error) {
    console.error("GDP comparison failed:", error);
    output.textContent = "Could not load GDP data. Check your internet and try again.";
  }
}

document.getElementById("compareButton")?.addEventListener("click", compareEconomies);
loadComparisonCountries();

loadCountries();


// EconoWorld 3D Earth Explorer
(function initEconoWorldGlobe() {
  const container = document.getElementById("earth-globe");

  if (!container || typeof Globe !== "function") {
    console.error("3D Earth library or container is missing.");
    return;
  }

  try {
    const earth = Globe()(container)
      .globeImageUrl(
        "https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-night.jpg"
      )
      .backgroundColor("rgba(0,0,0,0)")
      .showAtmosphere(true)
      .atmosphereColor("#39aaff")
      .atmosphereAltitude(0.18);
    earth
      .arcsData([
        { startLat: 22.5726, startLng: 88.3639, endLat: 28.6139, endLng: 77.2090 },
        { startLat: 22.5726, startLng: 88.3639, endLat: 40.7128, endLng: -74.0060 },
        { startLat: 28.6139, startLng: 77.2090, endLat: 39.9042, endLng: 116.4074 },
        { startLat: 51.5072, startLng: -0.1276, endLat: 40.7128, endLng: -74.0060 },
        { startLat: 35.6762, startLng: 139.6503, endLat: 39.9042, endLng: 116.4074 }
      ])
      .arcColor(() => "#35c9ff")
      .arcAltitude(0.18)
      .arcStroke(0.6)
      .arcsTransitionDuration(1200);
    window.econoWorldGlobe = earth;
    earth.controls().autoRotate = true;
    earth.controls().autoRotateSpeed = 0.45;
    earth.controls().enableZoom = true;

    function resizeEarth() {
      const width = container.clientWidth;
      const height = container.clientHeight;

      if (width > 0 && height > 0) {
        earth.width(width);
        earth.height(height);
      }
    }

    window.addEventListener("resize", resizeEarth);
    resizeEarth();

    console.log("EconoWorld 3D Earth initialized.");
  } catch (error) {
    console.error("Could not initialize 3D Earth:", error);
  }
})();


// EconoWorld Globe Country Markers: World Bank economic details
(function initGlobeCountryMarkers() {
  const container = document.getElementById("earth-globe");
  const panel = document.getElementById("globe-country-details");
  if (!container || typeof Globe !== "function" || !panel) return;

  let places = [];

  async function loadGlobeCountries() {
    const response = await fetch(
      "https://api.worldbank.org/v2/country?format=json&per_page=400"
    );
    if (!response.ok) throw new Error("World Bank country list unavailable");

    const json = await response.json();
    const countries = (json[1] || [])
      .filter(c =>
        c.region?.value !== "Aggregates" &&
        c.capitalCity &&
        c.longitude &&
        c.latitude &&
        Number.isFinite(Number(c.longitude)) &&
        Number.isFinite(Number(c.latitude))
      )
      .map(c => ({
        name: c.name,
        code: c.id,
        lat: Number(c.latitude),
        lng: Number(c.longitude)
      }));

    if (!countries.length) throw new Error("No country coordinates found");
    places = countries;
    window.econoWorldCountryPlaces = places;

    const globe = window.econoWorldGlobe;
    if (globe) {
      globe
        .pointsData(places)
        .pointLat("lat")
        .pointLng("lng")
        .pointColor(() => "#35c9ff")
        .pointAltitude(0.025)
        .pointRadius(0.22)
        .pointLabel(d => d.name)
        .onPointClick(d => showCountry(d));
    }

    console.log("EconoWorld country markers loaded:", places.length);
  }

  loadGlobeCountries().catch(error => {
    console.error("Could not load country markers:", error);
    panel.insertAdjacentHTML(
      "beforeend",
      "<small>Country markers could not be loaded. Check your internet connection.</small>"
    );
  });

  const money = value => {
    if (value == null) return "Unavailable";
    if (value >= 1e12) return "$" + (value / 1e12).toFixed(2) + "T";
    if (value >= 1e9) return "$" + (value / 1e9).toFixed(2) + "B";
    return "$" + Number(value).toLocaleString("en-US", { maximumFractionDigits: 0 });
  };

  async function latestIndicator(code, indicator) {
    const url = `https://api.worldbank.org/v2/country/${code}/indicator/${indicator}?format=json&per_page=30`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("World Bank request failed");
    const json = await response.json();
    const rows = (json[1] || []).filter(row => row.value !== null);
    if (!rows.length) return null;
    const row = rows[0];
    return { value: Number(row.value), year: Number(row.date) };
  }

  async function showCountry(country) {
    panel.replaceChildren();
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "COUNTRY INTELLIGENCE";
    const heading = document.createElement("h3");
    heading.textContent = country.name;
    const status = document.createElement("p");
    status.textContent = "Loading latest available World Bank indicators…";
    panel.append(eyebrow, heading, status);

    try {
      const [gdp, growth, inflation] = await Promise.all([
        latestIndicator(country.code, "NY.GDP.MKTP.CD"),
        latestIndicator(country.code, "NY.GDP.MKTP.KD.ZG"),
        latestIndicator(country.code, "FP.CPI.TOTL.ZG")
      ]);

      const metrics = document.createElement("div");
      metrics.className = "country-metrics";
      const items = [
        ["Nominal GDP", gdp ? money(gdp.value) : "Unavailable", gdp?.year],
        ["Real GDP growth", growth ? growth.value.toFixed(2) + "%" : "Unavailable", growth?.year],
        ["Inflation", inflation ? inflation.value.toFixed(2) + "%" : "Unavailable", inflation?.year]
      ];

      for (const [label, value, year] of items) {
        const card = document.createElement("div");
        card.className = "metric";
        const name = document.createElement("span");
        name.textContent = label;
        const strong = document.createElement("strong");
        strong.textContent = value;
        const date = document.createElement("span");
        date.textContent = year ? "Data year: " + year : "No recent data available";
        card.append(name, strong, date);
        metrics.appendChild(card);
      }

      const source = document.createElement("small");
      source.textContent = "Source: World Bank Open Data. Indicators may have different latest available years.";
      status.textContent = "Latest available indicators";
      panel.append(metrics, source);
    } catch (error) {
      status.textContent = "Economic data could not be loaded. Check your internet connection and try again.";
      console.error("Globe country data failed:", error);
    }
  }

  // Add clickable markers to the existing globe instance when available.
  // The main globe initializer exposes its instance through this local hook below.
  window.econoWorldShowCountry = showCountry;
  window.econoWorldCountryPlaces = places;

  const existingGlobe = window.econoWorldGlobe;
  if (existingGlobe) {
    existingGlobe
      .pointsData(places)
      .pointLat("lat")
      .pointLng("lng")
      .pointColor(() => "#35c9ff")
      .pointAltitude(0.025)
      .pointRadius(0.32)
      .pointLabel(d => d.name)
      .onPointClick(d => showCountry(d));
  } else {
    panel.insertAdjacentHTML(
      "beforeend",
      '<small>Country data is ready. If markers do not appear, the globe initializer needs to expose its instance.</small>'
    );
  }
})();


// Global GDP Chart: countries with latest available World Bank data
async function initGDPComparisonChart() {
  const canvas = document.getElementById("gdpComparisonChart");
  if (!canvas || typeof Chart === "undefined") {
    console.error("GDP chart canvas or Chart.js is missing.");
    return;
  }

  try {
    const response = await fetch(
      "https://api.worldbank.org/v2/country?format=json&per_page=400"
    );
    if (!response.ok) throw new Error("Could not load country list.");

    const countryData = await response.json();
    const countries = (countryData[1] || []).filter(country =>
      country.region && country.region.value !== "Aggregates"
    );

    const results = await Promise.all(countries.map(async country => {
      try {
        const res = await fetch(
          `https://api.worldbank.org/v2/country/${country.id}/indicator/NY.GDP.MKTP.CD?format=json&per_page=30`
        );
        if (!res.ok) return null;
        const data = await res.json();
        const latest = (data[1] || []).find(item => item.value !== null);
        if (!latest) return null;

        return {
          country: country.name,
          year: latest.date,
          gdp: latest.value / 1e12
        };
      } catch {
        return null;
      }
    }));

    const available = results
      .filter(item => item && Number.isFinite(item.gdp))
      .sort((a, b) => b.gdp - a.gdp);

    const existing = Chart.getChart(canvas);
    if (existing) existing.destroy();

    canvas.height = Math.max(650, available.length * 28);

    new Chart(canvas, {
      type: "bar",
      data: {
        labels: available.map(item => `${item.country} (${item.year})`),
        datasets: [{
          label: "GDP (trillion US dollars)",
          data: available.map(item => item.gdp),
          backgroundColor: available.map((_, i) =>
            i === 0 ? "#f59e0b" : "#38bdf8"
          ),
          borderWidth: 0,
          borderRadius: 3
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: context => context.raw == null
                ? "GDP data unavailable"
                : "$" + context.raw.toFixed(3) + " trillion"
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            title: { display: true, text: "Trillion US dollars" }
          },
          y: {
            ticks: { autoSkip: false }
          }
        }
      }
    });

    canvas.parentElement.style.height = `${Math.max(650, available.length * 28)}px`;
    const heading = canvas.parentElement.querySelector("h3");
    if (heading) heading.textContent = "Global GDP Ranking — All Available Countries";
    console.log("Global GDP chart loaded:", available.length, "countries");
  } catch (error) {
    console.error("Global GDP chart failed:", error);
  }
}

// Global chart disabled: comparison chart updates when Compare Countries is pressed.

// EconoWorld Economic Analysis: World Bank indicators
async function loadEconomicAnalysis() {
  const first = document.getElementById("countryOne");
  const second = document.getElementById("countryTwo");
  const summary = document.getElementById("economicSummary");

  if (!first || !second || !summary) return;
  if (!first.value || !second.value || first.value === second.value) {
    summary.textContent = "Choose two different countries above, then press Compare Countries.";
    return;
  }

  summary.textContent = "Loading GDP growth and inflation data from the World Bank...";

  const indicators = {
    gdp: "NY.GDP.MKTP.CD",
    growth: "NY.GDP.MKTP.KD.ZG",
    inflation: "FP.CPI.TOTL.ZG"
  };

  async function fetchIndicator(countryCode, indicator) {
    const url = `https://api.worldbank.org/v2/country/${countryCode}/indicator/${indicator}?format=json&per_page=30`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`World Bank request failed: ${indicator}`);

    const json = await response.json();
    return (json[1] || [])
      .filter(item => item.value !== null)
      .map(item => ({
        year: Number(item.date),
        value: Number(item.value)
      }))
      .sort((a, b) => a.year - b.year);
  }

  try {
    const selections = [first, second].map(select => ({
      code: select.value,
      name: select.options[select.selectedIndex].text
    }));

    const countries = await Promise.all(selections.map(async country => {
      const [gdp, growth, inflation] = await Promise.all([
        fetchIndicator(country.code, indicators.gdp),
        fetchIndicator(country.code, indicators.growth),
        fetchIndicator(country.code, indicators.inflation)
      ]);

      const latestGDP = gdp[gdp.length - 1] || null;
      const latestGrowth = growth[growth.length - 1] || null;
      const latestInflation = inflation[inflation.length - 1] || null;

      return { ...country, gdp, growth, inflation, latestGDP, latestGrowth, latestInflation };
    }));

    summary.replaceChildren();

    countries.forEach(country => {
      const card = document.createElement("article");
      const title = document.createElement("h3");
      const details = document.createElement("p");

      title.textContent = country.name;
      details.textContent = [
        country.latestGDP
          ? `GDP: $${(country.latestGDP.value / 1e12).toFixed(3)} trillion (Data year: ${country.latestGDP.year})`
          : "GDP unavailable",
        country.latestGrowth
          ? `Real GDP growth: ${country.latestGrowth.value.toFixed(2)}% (Data year: ${country.latestGrowth.year})`
          : "Real GDP growth unavailable",
        country.latestInflation
          ? `Inflation: ${country.latestInflation.value.toFixed(2)}% (Data year: ${country.latestInflation.year})`
          : "Inflation unavailable"
      ].join(" | ");

      const source = document.createElement("small");
      source.textContent = "Source: World Bank API | Indicator codes: NY.GDP.MKTP.CD, NY.GDP.MKTP.KD.ZG, FP.CPI.TOTL.ZG";
      source.style.display = "block";
      source.style.marginTop = "8px";
      source.style.color = "#91a5bd";

      card.append(title, details, source);
      summary.appendChild(card);
    });

    function drawChart(canvasId, type, datasets, labels, title, yLabel) {
      const canvas = document.getElementById(canvasId);
      if (!canvas || typeof Chart === "undefined") return;

      const existing = Chart.getChart(canvas);
      if (existing) existing.destroy();

      new Chart(canvas, {
        type,
        data: { labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          ...(type === "bar" ? { indexAxis: "y" } : {}),
          plugins: {
            title: { display: true, text: title },
            tooltip: { enabled: true }
          },
          scales: {
            x: { title: { display: true, text: type === "line" ? "Year" : yLabel } },
            y: { beginAtZero: type === "bar", title: { display: true, text: type === "line" ? yLabel : "" } }
          }
        }
      });
    }

    const gdpCountries = countries.filter(country => country.latestGDP);
    drawChart(
      "economicBarChart",
      "bar",
      [{
        label: "GDP (trillion US dollars)",
        data: gdpCountries.map(country => country.latestGDP.value / 1e12),
        backgroundColor: ["#38bdf8", "#f59e0b"]
      }],
      gdpCountries.map(country => `${country.name} (${country.latestGDP.year})`),
      "Latest available GDP comparison",
      "GDP (trillion US dollars)"
    );

    const years = [...new Set(countries.flatMap(country =>
      country.growth.map(item => item.year)
    ))].sort((a, b) => a - b);

    drawChart(
      "economicHistoryChart",
      "line",
      countries.map((country, index) => ({
        label: `${country.name} real GDP growth (%)`,
        data: years.map(year => {
          const point = country.growth.find(item => item.year === year);
          return point ? point.value : null;
        }),
        borderColor: index === 0 ? "#38bdf8" : "#f59e0b",
        backgroundColor: index === 0 ? "#38bdf8" : "#f59e0b",
        tension: 0.2,
        spanGaps: false
      })),
      years,
      "Historical real GDP growth",
      "Growth (%)"
    );

    const inflationCountries = countries.filter(country => country.latestInflation);
    drawChart(
      "inflationChart",
      "bar",
      [{
        label: "Inflation (%)",
        data: inflationCountries.map(country => country.latestInflation.value),
        backgroundColor: ["#38bdf8", "#f59e0b"]
      }],
      inflationCountries.map(country => `${country.name} (${country.latestInflation.year})`),
      "Latest available inflation rate",
      "Inflation (%)"
    );

    const formula = document.getElementById("growthFormula");
    if (formula) {
      formula.textContent =
        "Real GDP growth (%) = annual percentage change in GDP at constant prices. " +
        "World Bank indicator: NY.GDP.MKTP.KD.ZG. " +
        "Nominal GDP growth can differ because it also reflects price changes.";
    }

    console.log("Economic analysis loaded from World Bank data.");
  } catch (error) {
    console.error("Economic analysis failed:", error);
    summary.textContent = "Could not load economic indicators. Check your internet and try again.";
  }
}

// Run economic analysis when the comparison button is pressed.
document.getElementById("compareButton")?.addEventListener("click", loadEconomicAnalysis);
// ===============================
// GLOBAL ECONOMIC HEATMAP
// ===============================

async function loadGlobalEconomicHeatmap() {
  const indicatorSelect = document.getElementById("heatmapIndicator");
  const heatmapGrid = document.getElementById("heatmapGrid");
  const heatmapStatus = document.getElementById("heatmapStatus");
  const loadButton = document.getElementById("loadHeatmap");

  if (!indicatorSelect || !heatmapGrid || !heatmapStatus || !loadButton) {
    return;
  }

  const searchInput = document.getElementById("heatmapSearch");
  const searchTerm = searchInput
    ? searchInput.value.trim().toLowerCase()
    : "";

  const indicator = indicatorSelect.value;

  heatmapStatus.textContent = "Loading World Bank data...";
  heatmapGrid.innerHTML = "";
  loadButton.disabled = true;

  try {
    const url =
      `https://api.worldbank.org/v2/country/all/indicator/${indicator}?format=json&per_page=400&mrv=1`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("World Bank request failed.");
    }

    const data = await response.json();
    const records = data[1];

    if (!Array.isArray(records)) {
      throw new Error("No indicator data was returned.");
    }

    const countries = records
      .filter(item =>
        item &&
        item.country &&
        item.country.value &&
        item.value !== null &&
        Number.isFinite(Number(item.value)) &&
        item.countryiso3code &&
        /^[A-Z]{3}$/.test(item.countryiso3code) &&
        item.countryiso3code !== "AFE" &&
        item.countryiso3code !== "AFW" &&
        item.countryiso3code !== "ARB" &&
        item.countryiso3code !== "CEB" &&
        item.countryiso3code !== "CSS" &&
        item.countryiso3code !== "EAP" &&
        item.countryiso3code !== "EAR" &&
        item.countryiso3code !== "EAS" &&
        item.countryiso3code !== "ECA" &&
        item.countryiso3code !== "ECS" &&
        item.countryiso3code !== "EMU" &&
        item.countryiso3code !== "EUU" &&
        item.countryiso3code !== "FCS" &&
        item.countryiso3code !== "HIC" &&
        item.countryiso3code !== "HPC" &&
        item.countryiso3code !== "LAC" &&
        item.countryiso3code !== "LDC" &&
        item.countryiso3code !== "LIC" &&
        item.countryiso3code !== "LMC" &&
        item.countryiso3code !== "LMY" &&
        item.countryiso3code !== "MEA" &&
        item.countryiso3code !== "MIC" &&
        item.countryiso3code !== "MNA" &&
        item.countryiso3code !== "NAC" &&
        item.countryiso3code !== "OEC" &&
        item.countryiso3code !== "OSS" &&
        item.countryiso3code !== "PRE" &&
        item.countryiso3code !== "PSS" &&
        item.countryiso3code !== "SAS" &&
        item.countryiso3code !== "SSA" &&
        item.countryiso3code !== "SSF" &&
        item.countryiso3code !== "SST" &&
        item.countryiso3code !== "TEA" &&
        item.countryiso3code !== "TLA" &&
        item.countryiso3code !== "TMN" &&
        item.countryiso3code !== "TSA" &&
        item.countryiso3code !== "TSS" &&
        item.countryiso3code !== "UMC" &&
        item.countryiso3code !== "WLD"
      )
      .sort((a, b) => Number(a.value) - Number(b.value));

    if (countries.length === 0) {
      heatmapStatus.textContent = "No data available for this indicator.";
      return;
    }

    const values = countries.map(item => Number(item.value));
    const min = Math.min(...values);
    const max = Math.max(...values);

    const formatValue = value => {
      if (indicator === "SP.POP.TOTL") {
        return Number(value).toLocaleString("en-US", {
          maximumFractionDigits: 0
        });
      }

      return `${Number(value).toFixed(2)}%`;
    };

    countries.forEach(item => {
      const value = Number(item.value);
      const ratio = max === min ? 0.5 : (value - min) / (max - min);

      const tile = document.createElement("article");
      tile.className = "heatmap-tile";
      tile.style.setProperty("--heat", ratio.toFixed(3));

      const name = document.createElement("h3");
      name.textContent = item.country.value;

      const amount = document.createElement("p");
      amount.textContent = formatValue(value);

      const year = document.createElement("small");
      year.textContent = `Year: ${item.date}`;

      tile.append(name, amount, year);
      if (
        searchTerm &&
        !item.country.value.toLowerCase().includes(searchTerm)
      ) {
        return;
      }

      heatmapGrid.appendChild(tile);
    });

    heatmapStatus.textContent =
      `Showing ${countries.length} countries with available data.`;

  } catch (error) {
    console.error("Heatmap error:", error);
    heatmapStatus.textContent =
      "Unable to load heatmap data. Check your internet connection and try again.";
  } finally {
    loadButton.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const loadButton = document.getElementById("loadHeatmap");

  if (loadButton) {
    loadButton.addEventListener("click", loadGlobalEconomicHeatmap);
  }

  const searchInput = document.getElementById("heatmapSearch");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const tiles = document.querySelectorAll("#heatmapGrid .heatmap-tile");
      const query = searchInput.value.trim().toLowerCase();

      tiles.forEach(tile => {
        const countryName = tile.querySelector("h3")?.textContent.toLowerCase() || "";
        tile.style.display = countryName.includes(query) ? "" : "none";
      });
    });
  }
});

// EconoWorld Interactive 2D World Map
(async function initInteractiveWorldMap() {
  const container = document.getElementById("interactive-world-map");
  const status = document.getElementById("world-map-status");
  const details = document.getElementById("world-map-country-details");

  if (!container || !status || !details) return;

  if (typeof d3 === "undefined" || typeof topojson === "undefined") {
    status.textContent = "Map libraries could not load. Check your internet connection.";
    return;
  }

  try {
    status.textContent = "Loading world countries...";

    const response = await fetch(
      "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
    );

    if (!response.ok) throw new Error("World map data request failed.");

    const world = await response.json();
    const countries = topojson.feature(
      world,
      world.objects.countries
    ).features;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.round(width * 0.52);

    const svg = d3.select(container)
      .append("svg")
      .attr("viewBox", `0 0 ${width} ${height}`)
      .attr("role", "img")
      .attr("aria-label", "Interactive world map");

    const projection = d3.geoNaturalEarth1()
      .fitSize([width - 24, height - 24], {
        type: "FeatureCollection",
        features: countries
      });

    projection.translate([width / 2, height / 2]);
    const path = d3.geoPath(projection);

    svg.selectAll("path")
      .data(countries)
      .join("path")
      .attr("class", "country")
      .attr("d", path)
      .attr("tabindex", 0)
      .attr("role", "button")
      .attr("aria-label", d => `Select country ${d.id}`)
      .on("click", async function(event, country) {
        svg.selectAll(".country").classed("selected", false);
        d3.select(this).classed("selected", true);

        details.replaceChildren();
        const loading = document.createElement("p");
        loading.textContent = "Loading country and economic data...";
        details.append(loading);

        try {
          const countryResponse = await fetch(
            "https://api.worldbank.org/v2/country?format=json&per_page=400"
          );
          if (!countryResponse.ok) throw new Error("World Bank country lookup failed");

          const countryResult = await countryResponse.json();
          const countryList = countryResult[1] || [];
          const numericCode = String(country.id).padStart(3, "0");

          const codeResponse = await fetch(
            "https://raw.githubusercontent.com/datasets/country-codes/master/data/country-codes.csv"
          );
          if (!codeResponse.ok) throw new Error("Country code dataset unavailable");

          const csvText = await codeResponse.text();
          const rows = d3.csvParse(csvText);
          const mapping = rows.find(row =>
            String(row["ISO3166-1-numeric"] || "").padStart(3, "0") === numericCode
          );

          const code = mapping ? mapping["ISO3166-1-Alpha-3"] : null;
          const selected = countryList.find(c => c.id === code);

          if (!selected) throw new Error("Country code mapping not found for " + numericCode);

          const name = selected.name;

          async function getIndicator(indicator) {
            const url =
              `https://api.worldbank.org/v2/country/${code}/indicator/${indicator}?format=json&per_page=30`;
            const response = await fetch(url);
            if (!response.ok) return null;
            const json = await response.json();
            const row = (json[1] || []).find(item => item.value !== null);
            return row ? { value: Number(row.value), year: row.date } : null;
          }

          const [gdp, growth, inflation, population] = await Promise.all([
            getIndicator("NY.GDP.MKTP.CD"),
            getIndicator("NY.GDP.MKTP.KD.ZG"),
            getIndicator("FP.CPI.TOTL.ZG"),
            getIndicator("SP.POP.TOTL")
          ]);

          details.replaceChildren();
          const heading = document.createElement("h3");
          heading.textContent = name;
          details.append(heading);

          const metrics = [
            ["Nominal GDP", gdp, v => "$" + v.toLocaleString("en-US", { maximumFractionDigits: 0 })],
            ["Real GDP growth", growth, v => v.toFixed(2) + "%"],
            ["Inflation", inflation, v => v.toFixed(2) + "%"],
            ["Population", population, v => v.toLocaleString("en-US", { maximumFractionDigits: 0 })]
          ];

          metrics.forEach(([label, item, format]) => {
            const line = document.createElement("p");
            line.textContent = `${label}: ${item ? format(item.value) + " (Year: " + item.year + ")" : "Unavailable"}`;
            details.append(line);
          });
        } catch (error) {
          console.error("Country economic lookup error:", error);
          details.replaceChildren();
          const message = document.createElement("p");
          message.textContent =
            "Could not load this country's data. Check your internet connection and try again.";
          details.append(message);
        }
      })
      .on("keydown", function(event, country) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }
      });

    status.textContent = `World map loaded: ${countries.length} country features.`;
  } catch (error) {
    console.error("Interactive world map error:", error);
    status.textContent =
      "Unable to load world map. Check your internet connection and reload.";
  }
})();

// Top 10 countries by HDI — UNDP Human Development Report 2025
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("hdiTop10Chart");

  if (!canvas || typeof Chart === "undefined") {
    console.error("HDI chart canvas or Chart.js is missing.");
    return;
  }

  if (Chart.getChart(canvas)) {
    Chart.getChart(canvas).destroy();
  }

  const hdiCountries = [
    { name: "Iceland", hdi: 0.972 },
    { name: "Norway", hdi: 0.970 },
    { name: "Switzerland", hdi: 0.970 },
    { name: "Denmark", hdi: 0.962 },
    { name: "Germany", hdi: 0.959 },
    { name: "Sweden", hdi: 0.959 },
    { name: "Australia", hdi: 0.958 },
    { name: "Hong Kong", hdi: 0.955 },
    { name: "Netherlands", hdi: 0.955 },
    { name: "Belgium", hdi: 0.951 }
  ];

  new Chart(canvas, {
    type: "bar",
    data: {
      labels: hdiCountries.map(country => country.name),
      datasets: [{
        label: "Human Development Index (HDI)",
        data: hdiCountries.map(country => country.hdi),
        backgroundColor: "rgba(48, 190, 170, 0.78)",
        borderColor: "#30beaa",
        borderWidth: 1,
        borderRadius: 5
      }]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: 900
      },
      plugins: {
        legend: {
          labels: {
            color: "#eaf2ff"
          }
        },
        tooltip: {
          callbacks: {
            label: context => " HDI: " + context.raw.toFixed(3)
          }
        }
      },
      scales: {
        x: {
          min: 0.90,
          max: 1.00,
          ticks: {
            color: "#d7e4f5",
            stepSize: 0.02
          },
          title: {
            display: true,
            text: "HDI score",
            color: "#eaf2ff"
          },
          grid: {
            color: "rgba(180, 205, 235, 0.12)"
          }
        },
        y: {
          ticks: {
            color: "#eaf2ff"
          },
          grid: {
            display: false
          }
        }
      }
    }
  });

  console.log("Top 10 HDI chart loaded successfully.");
});

// Top 10 largest economies by latest available nominal GDP
document.addEventListener("DOMContentLoaded", async () => {
  const canvas = document.getElementById("top10GdpChart");
  const status = document.getElementById("top10GdpStatus");

  if (!canvas || typeof Chart === "undefined") return;

  try {
    status.textContent = "Loading GDP data from World Bank...";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    let response;
    try {
      response = await fetch(
        "https://api.worldbank.org/v2/country/all/indicator/NY.GDP.MKTP.CD?format=json&per_page=20000",
        { signal: controller.signal }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) throw new Error("World Bank request failed");

    const json = await response.json();
    if (!Array.isArray(json) || !Array.isArray(json[1])) {
      throw new Error("GDP data unavailable");
    }

    const latest = new Map();

    for (const item of json[1]) {
      if (
        !item.country ||
        !item.country.id ||
        !item.country.value ||
        !item.value ||
        item.countryiso3code === "" ||
        (item.region && item.region.id === "NA")
      ) continue;

      const key = item.country.id;

      if (!latest.has(key)) {
        latest.set(key, {
          name: item.country.value,
          value: Number(item.value),
          year: item.date
        });
      }
    }

    const top10 = [...latest.values()]
      .filter(item => Number.isFinite(item.value) && item.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    if (!top10.length) throw new Error("No usable GDP records found");

    const existing = Chart.getChart(canvas);
    if (existing) existing.destroy();

    new Chart(canvas, {
      type: "bar",
      data: {
        labels: top10.map(item => item.name + " (" + item.year + ")"),
        datasets: [{
          label: "Nominal GDP (trillion US$)",
          data: top10.map(item => item.value / 1e12),
          backgroundColor: "rgba(73, 145, 255, 0.78)",
          borderColor: "#4991ff",
          borderWidth: 1,
          borderRadius: 5
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: "#eaf2ff" }
          },
          tooltip: {
            callbacks: {
              label: context =>
                " GDP: $" + context.raw.toFixed(2) + " trillion"
            }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            ticks: { color: "#d7e4f5" },
            title: {
              display: true,
              text: "GDP (trillion US$)",
              color: "#eaf2ff"
            },
            grid: { color: "rgba(180, 205, 235, 0.12)" }
          },
          y: {
            ticks: { color: "#eaf2ff" },
            grid: { display: false }
          }
        }
      }
    });

    status.textContent =
      "Showing the latest available GDP data. The year may differ by country.";
    console.log("Top 10 GDP chart loaded.", top10);
  } catch (error) {
    console.error("Top 10 GDP chart error:", error);
    status.textContent =
      "Could not load GDP data. Check your internet connection and reload.";
  }
});
