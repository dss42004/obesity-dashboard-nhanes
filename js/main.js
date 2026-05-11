const DATA_PATH = "data/nhanes_obesity_subset.csv";

// Global filters
let currentFilters = {
  sex: null,
  race: null,
  ageGroup: null,
};

let fullData = []; // store full dataset so filters can use it

const raceColorScale = d3
  .scaleOrdinal()
  .domain([
    "Mexican American",
    "Other Hispanic",
    "Non-Hispanic White",
    "Non-Hispanic Black",
    "Other/Multiracial",
  ])
  .range([
    "#4E79A7",
    "#F28E2B",
    "#E15759",
    "#76B7B2",
    "#59A14F",
  ]);

d3.csv(DATA_PATH, rowConverter)
  .then((data) => {
    console.log("Loaded rows:", data.length);
    fullData = data;

    // Filter invalid BMI and income
    const cleaned = data.filter((d) => d.bmi > 0 && !isNaN(d.bmi));

    drawSexChart(cleaned);
    drawRaceChart(cleaned);
    drawAgeChart(cleaned);
    drawIncomeScatter(cleaned);
  })
  .catch((err) => {
    console.error("Error loading data:", err);
  });

// --- DATA CLEANING / PARSING ---

function rowConverter(d) {
  const bmi = +d.BMI || +d.BMXBMI || NaN; // adjust if your column name is different
  const age = +d.RIDAGEYR;
  const sexCode = d.RIAGENDR ? +d.RIAGENDR : NaN;
  const raceCode = d.RIDRETH1 ? +d.RIDRETH1 : NaN;
  const incomeRatio = d.INDFMPIR ? +d.INDFMPIR : NaN;

  const sex = mapSex(sexCode);
  const race = mapRace(raceCode);
  const ageGroup = getAgeGroup(age);
  const obese = bmi >= 30 ? 1 : 0;

  return {
    bmi,
    age,
    sexCode,
    sex,
    raceCode,
    race,
    incomeRatio,
    ageGroup,
    obese,
  };
}

function mapSex(code) {
  if (code === 1) return "Male";
  if (code === 2) return "Female";
  return "Other/Unknown";
}

function mapRace(code) {
  // NHANES RIDRETH1 typical coding
  switch (code) {
    case 1:
      return "Mexican American";
    case 2:
      return "Other Hispanic";
    case 3:
      return "Non-Hispanic White";
    case 4:
      return "Non-Hispanic Black";
    case 5:
      return "Other/Multiracial";
    default:
      return "Unknown";
  }
}

function getAgeGroup(age) {
  if (isNaN(age)) return "Unknown";
  if (age < 20) return "0–19";
  if (age < 40) return "20–39";
  if (age < 60) return "40–59";
  return "60+";
}

// --- UTILS FOR AGGREGATION ---

function aggregateObesityByCategory(data, accessor) {
  const grouped = d3.group(data, accessor);
  const result = [];

  for (const [key, values] of grouped.entries()) {
    if (key === undefined || key === null || key === "Unknown") continue;
    const n = values.length;
    const obeseCount = d3.sum(values, (d) => d.obese);
    const rate = (obeseCount / n) * 100;
    result.push({
      category: key,
      count: n,
      obeseCount,
      obeseRate: rate,
    });
  }

  return result;
}

// Apply current filters to dataset
function applyFilters(data) {
  return data.filter((d) => {
    if (currentFilters.sex && d.sex !== currentFilters.sex) return false;
    if (currentFilters.race && d.race !== currentFilters.race) return false;
    if (currentFilters.ageGroup && d.ageGroup !== currentFilters.ageGroup)
      return false;
    return true;
  });
}

// Helper: recompute subset & redraw ALL charts
function updateAllCharts() {
  drawSexChart(fullData, true);
  drawRaceChart(fullData, true);
  drawAgeChart(fullData, true);
  drawIncomeScatter(fullData, true);
}


// --- CHART HELPERS ---

function createSvg(containerSelector) {
  const container = d3.select(containerSelector);
  const width = container.node().clientWidth;
  const height = container.node().clientHeight;

  const margin = { top: 30, right: 20, bottom: 60, left: 50 };

  const svg = container
    .append("svg")
    .attr("width", width)
    .attr("height", height);

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const g = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  return { svg, g, width, height, innerWidth, innerHeight, margin };
}

function addAxisLabel(g, innerWidth, innerHeight, label, position) {
  if (position === "left") {
    g.append("text")
      .attr("class", "axis-label")
      .attr("transform", "rotate(-90)")
      .attr("x", -innerHeight / 2)
      .attr("y", -40)
      .attr("text-anchor", "middle")
      .text(label);
  } else if (position === "bottom") {
    g.append("text")
      .attr("class", "axis-label")
      .attr("x", innerWidth / 2)
      .attr("y", innerHeight + 40)
      .attr("text-anchor", "middle")
      .text(label);
  }
}

// --- CHART 1: OBESITY BY SEX ---

function drawSexChart(data, clear = false) {
  const container = d3.select("#chart-sex");
  if (clear) container.select("svg").remove();

  const stats = aggregateObesityByCategory(data, (d) => d.sex).sort((a, b) =>
    d3.ascending(a.category, b.category)
  );

  const { g, innerWidth, innerHeight } = createSvg("#chart-sex");

  const x = d3
    .scaleBand()
    .domain(stats.map((d) => d.category))
    .range([0, innerWidth])
    .padding(0.2);

  const y = d3
    .scaleLinear()
    .domain([0, d3.max(stats, (d) => d.obeseRate) * 1.1 || 1])
    .nice()
    .range([innerHeight, 0]);

  const xAxis = d3.axisBottom(x);
  const yAxis = d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%");

  g.append("g").attr("transform", `translate(0,${innerHeight})`).call(xAxis);

  g.append("g").call(yAxis);

  addAxisLabel(g, innerWidth, innerHeight, "Sex", "bottom");
  addAxisLabel(g, innerWidth, innerHeight, "Obesity rate (%)", "left");

  // bars
  g.selectAll(".bar")
    .data(stats)
    .enter()
    .append("rect")
    .attr("class", "bar")
    .attr("x", (d) => x(d.category))
    .attr("y", (d) => y(d.obeseRate))
    .attr("width", x.bandwidth())
    .attr("height", (d) => innerHeight - y(d.obeseRate))
    .attr("fill", (d) => {
      if (!currentFilters.sex) return "#4f46e5";
      return d.category === currentFilters.sex ? "#1d4ed8" : "#cccccc";
    })
    .attr("opacity", (d) => {
      if (!currentFilters.sex) return 1;
      return d.category === currentFilters.sex ? 1 : 0.4;
    })
    .style("cursor", "pointer")
    .on("click", (event, d) => {
      // toggle filter
      currentFilters.sex =
        currentFilters.sex === d.category ? null : d.category;
      updateAllCharts();
    });

  // labels
  g.selectAll(".bar-label")
    .data(stats)
    .enter()
    .append("text")
    .attr("class", "bar-label")
    .attr("x", (d) => x(d.category) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.obeseRate) - 4)
    .attr("text-anchor", "middle")
    .text((d) => d.obeseRate.toFixed(1) + "%");
}

// --- CHART 2: OBESITY BY RACE/ETHNICITY ---

function drawRaceChart(data, clear = false) {
  const container = d3.select("#chart-race");
  if (clear) container.select("svg").remove();

  const stats = aggregateObesityByCategory(data, (d) => d.race).sort((a, b) =>
    d3.descending(a.obeseRate, b.obeseRate)
  );

  const { g, innerWidth, innerHeight } = createSvg("#chart-race");

  const x = d3
    .scaleBand()
    .domain(stats.map((d) => d.category))
    .range([0, innerWidth])
    .padding(0.25);

  const y = d3
    .scaleLinear()
    .domain([0, d3.max(stats, (d) => d.obeseRate) * 1.1 || 1])
    .nice()
    .range([innerHeight, 0]);

  const xAxis = d3.axisBottom(x);
  const yAxis = d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%");

  g.append("g")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(xAxis)
    .selectAll("text")
    .attr("transform", "rotate(-20)")
    .style("text-anchor", "end");

  g.append("g").call(yAxis);

  g.append("text")
    .attr("class", "axis-label")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 55)
    .attr("text-anchor", "middle")
    .text("Race/Ethnicity");
  addAxisLabel(g, innerWidth, innerHeight, "Obesity rate (%)", "left");


  g.selectAll(".bar")
    .data(stats)
    .enter()
    .append("rect")
    .attr("class", "bar")
    .attr("x", (d) => x(d.category))
    .attr("y", (d) => y(d.obeseRate))
    .attr("width", x.bandwidth())
    .attr("height", (d) => innerHeight - y(d.obeseRate))
    .attr("fill", (d) => {
      if (!currentFilters.race) return raceColorScale(d.category);
      return d.category === currentFilters.race
      ? raceColorScale(d.category)
      : "#cccccc";
    })
    .attr("opacity", (d) => {
      if (!currentFilters.race) return 1;
      return d.category === currentFilters.race ? 1 : 0.4;
    })
    .style("cursor", "pointer")
    .on("click", (event, d) => {
      currentFilters.race =
        currentFilters.race === d.category ? null : d.category;
      updateAllCharts();
    });

  g.selectAll(".bar-label")
    .data(stats)
    .enter()
    .append("text")
    .attr("class", "bar-label")
    .attr("x", (d) => x(d.category) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.obeseRate) - 4)
    .attr("text-anchor", "middle")
    .text((d) => d.obeseRate.toFixed(1) + "%");
}

// --- CHART 3: OBESITY BY AGE GROUP ---

function drawAgeChart(data, clear = false) {
  const container = d3.select("#chart-age");
  if (clear) container.select("svg").remove();

  const stats = aggregateObesityByCategory(data, (d) => d.ageGroup);

  const ageOrder = ["0–19", "20–39", "40–59", "60+"];
  const statsOrdered = stats
    .filter((d) => ageOrder.includes(d.category))
    .sort(
      (a, b) => ageOrder.indexOf(a.category) - ageOrder.indexOf(b.category)
    );

  const { g, innerWidth, innerHeight } = createSvg("#chart-age");

  const x = d3
    .scaleBand()
    .domain(statsOrdered.map((d) => d.category))
    .range([0, innerWidth])
    .padding(0.25);

  const y = d3
    .scaleLinear()
    .domain([0, d3.max(statsOrdered, (d) => d.obeseRate) * 1.1 || 1])
    .nice()
    .range([innerHeight, 0]);

  const xAxis = d3.axisBottom(x);
  const yAxis = d3.axisLeft(y).ticks(6).tickFormat((d) => d + "%");

  g.append("g").attr("transform", `translate(0,${innerHeight})`).call(xAxis);

  g.append("g").call(yAxis);

  addAxisLabel(g, innerWidth, innerHeight, "Age group (years)", "bottom");
  addAxisLabel(g, innerWidth, innerHeight, "Obesity rate (%)", "left");

  const line = d3
    .line()
    .x((d) => x(d.category) + x.bandwidth() / 2)
    .y((d) => y(d.obeseRate));

  g.append("path")
    .datum(statsOrdered)
    .attr("fill", "none")
    .attr("stroke", "#2563eb")
    .attr("stroke-width", 2)
    .attr("d", line);

  g.selectAll(".dot")
    .data(statsOrdered)
    .enter()
    .append("circle")
    .attr("class", "dot")
    .attr("cx", (d) => x(d.category) + x.bandwidth() / 2)
    .attr("cy", (d) => y(d.obeseRate))
    .attr("r", (d) =>
      !currentFilters.ageGroup || currentFilters.ageGroup === d.category ? 6 : 4
    )
    .attr("fill", (d) => {
      if (!currentFilters.ageGroup) return "#2563eb";
      return d.category === currentFilters.ageGroup ? "#2563eb" : "#cccccc";
    })
    .attr("opacity", (d) => {
      if (!currentFilters.ageGroup) return 1;
      return d.category === currentFilters.ageGroup ? 1 : 0.3;
    })
    .style("cursor", "pointer")
    .on("click", (event, d) => {
      currentFilters.ageGroup =
        currentFilters.ageGroup === d.category ? null : d.category;
      updateAllCharts();
    });

  g.selectAll(".bar-label")
    .data(statsOrdered)
    .enter()
    .append("text")
    .attr("class", "bar-label")
    .attr("x", (d) => x(d.category) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.obeseRate) - 6)
    .attr("text-anchor", "middle")
    .text((d) => d.obeseRate.toFixed(1) + "%");
}

// --- CHART 4: BMI vs INCOME ---

function drawIncomeScatter(data, clear = false) {
  const container = d3.select("#chart-income");
  if (clear) container.select("svg").remove();

  const filtered = data.filter(
    (d) => !isNaN(d.bmi) && !isNaN(d.incomeRatio) && d.incomeRatio > 0
  );

  const { g, innerWidth, innerHeight } = createSvg("#chart-income");

  const x = d3
    .scaleLinear()
    .domain(d3.extent(filtered, (d) => d.incomeRatio))
    .nice()
    .range([0, innerWidth]);

  const y = d3
    .scaleLinear()
    .domain(d3.extent(filtered, (d) => d.bmi))
    .nice()
    .range([innerHeight, 0]);

  const xAxis = d3.axisBottom(x);
  const yAxis = d3.axisLeft(y);

  g.append("g").attr("transform", `translate(0,${innerHeight})`).call(xAxis);

  g.append("g").call(yAxis);

  addAxisLabel(
    g,
    innerWidth,
    innerHeight,
    "Income-to-poverty ratio (INDFMPIR)",
    "bottom"
  );
  addAxisLabel(g, innerWidth, innerHeight, "BMI", "left");

  // Match the Race bar chart colors EXACTLY
  

  g.selectAll(".dot")
    .data(data)
    .enter()
    .append("circle")
    .attr("class", "dot")
    .attr("cx", (d) => x(d.incomeRatio))
    .attr("cy", (d) => y(d.bmi))
    .attr("r", 3)
    .attr("fill", (d) => {
      const match =
        (!currentFilters.sex || d.sex === currentFilters.sex) &&
        (!currentFilters.race || d.race === currentFilters.race) &&
        (!currentFilters.ageGroup || d.ageGroup === currentFilters.ageGroup);

      return match ? raceColorScale(d.race) : "#cccccc";
    })
    .attr("opacity", (d) => {
      const match =
        (!currentFilters.sex || d.sex === currentFilters.sex) &&
        (!currentFilters.race || d.race === currentFilters.race) &&
        (!currentFilters.ageGroup || d.ageGroup === currentFilters.ageGroup);

      return match ? 0.9 : 0.2;
    });

    //raise unfiltered points to top of grpah for better visibility
    g.selectAll(".dot")
      .filter(d => {
        return (
          (!currentFilters.sex || d.sex === currentFilters.sex) &&
          (!currentFilters.race || d.race === currentFilters.race) &&
          (!currentFilters.ageGroup || d.ageGroup === currentFilters.ageGroup)
        );
      })
      .raise();

  // Simple legend for race
  const races = Array.from(new Set(filtered.map((d) => d.race)));
  const legend = g
    .append("g")
    .attr("transform", `translate(${innerWidth - 140}, 10)`);

  races.forEach((race, i) => {
    const row = legend.append("g").attr(
      "transform",
      `translate(0, ${i * 18})`
    );

    row
      .append("rect")
      .attr("width", 10)
      .attr("height", 10)
      .attr("fill", raceColorScale(race));

    row
      .append("text")
      .attr("x", 15)
      .attr("y", 9)
      .attr("font-size", 11)
      .text(race);
  });
}

// --- RESET BUTTON: clear filters & redraw everything ---

d3.select("#resetFilters").on("click", () => {
  currentFilters = { sex: null, race: null, ageGroup: null };
  updateAllCharts();
});
