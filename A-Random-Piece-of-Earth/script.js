// // NASA EONET API
const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300&days=30&category=wildfires,volcanoes,drought,dustHaze,floods,landslides,waterColor";

// Map
const map = L.map("map").setView([20, 0], 2);

const ESRI_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const gibsLayer = L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/{time}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", {
  attribution: "NASA GIBS",
  time: "2026-12-07",
  maxNativeZoom: 9,
  maxZoom: 18
}).addTo(map);

const esriLayer = L.tileLayer(ESRI_URL, { attribution: "Tiles &copy; Esri", maxZoom: 18 });

const baseMaps = {
  "NASA GIBS": gibsLayer,
  "Esri": esriLayer
};
L.control.layers(baseMaps).addTo(map);

let marker;
let currentLayer = "NASA GIBS";
let currentEvent = null;

// ------------- Paragraphs and narrative ---------------
const satelliteInfo = {
  "NASA GIBS": "<strong>NASA GIBS (NOAA-20 VIIRS)</strong>: A polar-orbiting satellite circling Earth from pole to pole at ~824 km altitude. It stitches together a complete daytime global image every 24 hours—ideal for tracking smoke, dust plumes, and daily changes.",
  "Esri": "<strong>Esri World Imagery</strong>: A high-resolution global mosaic combining commercial satellite and aerial photography from recent years. Best for zooming in to inspect terrain details like craters, rivers, and landslide scars."
};

function updateSatelliteInfo(layerName) {
  pushToast(satelliteInfo[layerName]);
}

map.on("baselayerchange", function (e) {
  currentLayer = e.name;
  updateSatelliteInfo(e.name);
  renderBranches("root");
});

function pushToast(htmlContent) {
  if (!htmlContent) return;
  const stack = document.getElementById("toast-stack");

  const item = document.createElement("div");
  item.className = "toast glass";
  item.innerHTML = htmlContent;
  stack.appendChild(item);

  // automatically go to the latest message
  stack.scrollTop = stack.scrollHeight;
  return item;
}

// show GIBS info on initial load
updateSatelliteInfo("NASA GIBS");

// translate json into readable narrative
function buildNarrative(event, categoryId, eventDate, lat, lng) {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"}`;
  const lngStr = `${Math.abs(lng).toFixed(2)}°${lng >= 0 ? "E" : "W"}`;

  const templates = {
    wildfires: `On ${eventDate}, satellites detected active wildfire activity at ${event.title} (${latStr}, ${lngStr}). Switch to NASA GIBS to look for smoke plumes, or Esri to inspect the surrounding terrain.`,
    volcanoes: `Volcanic activity was recorded at ${event.title} (${latStr}, ${lngStr}) on ${eventDate}. Zoom in with Esri imagery to view the crater structure.`,
    drought: `Drought conditions were observed around ${event.title} (${latStr}, ${lngStr}) as of ${eventDate}, affecting local vegetation and water bodies.`,
    dustHaze: `A dust and haze event swept across ${event.title} (${latStr}, ${lngStr}) on ${eventDate}. Wide-view daily satellite imagery (NASA GIBS) captures these airborne plumes best.`,
    floods: `Flooding was reported near ${event.title} (${latStr}, ${lngStr}) on ${eventDate}. Compare the river basin in high-resolution imagery with daily satellite views.`,
    landslides: `A landslide occurred at ${event.title} (${latStr}, ${lngStr}) on ${eventDate}. Zooming in on high-resolution terrain imagery helps reveal the slope and surrounding landscape.`,
    waterColor: `Unusual water discoloration (such as algal blooms or sediment runoff) was spotted at ${event.title} (${latStr}, ${lngStr}) on ${eventDate}.`
  };

  return templates[categoryId] || `A natural event (${event.title}) was recorded at ${latStr}, ${lngStr} on ${eventDate}.`;
}

// ------------- Minimap functionality ---------------
const zoomByCategory = {
  dustHaze: 5,
  waterColor: 6,
  drought: 6,
  floods: 8,
  wildfires: 9,
  volcanoes: 10,
  landslides: 12
};

const miniMap = L.map("minimap", {
  center: [0, 0],
  zoom: -0.75,
  zoomControl: false,
  attributionControl: false,
  dragging: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  boxZoom: false,
  keyboard: false,
  tap: false
});

L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
  noWrap: true
}).addTo(miniMap);

const miniMarker = L.circleMarker([0, 0], {
  radius: 4.5,
  weight: 0,
  fillColor: "#349dff",
  fillOpacity: 0,
  opacity: 0
}).addTo(miniMap);

// ------------- Event display and interaction ---------------
function displayEvent(event) {
  currentEvent = event;
  const category = event.categories[0].title;
  const categoryId = event.categories[0].id;
  const latestGeometry = event.geometry[event.geometry.length - 1];
  const eventDate = latestGeometry.date.split("T")[0];
  const [longitude, latitude] = latestGeometry.coordinates;

  document.getElementById("event-title").textContent = event.title;
  document.getElementById("event-details").textContent = `${category} | ${eventDate} | ${latitude}, ${longitude}`;

  gibsLayer.options.time = eventDate;
  gibsLayer.redraw();

  const targetZoom = zoomByCategory[categoryId] || 8;
  map.setView([latitude, longitude], targetZoom);

  if (marker) {
    map.removeLayer(marker);
  }
  marker = L.marker([latitude, longitude]).addTo(map);

  marker.on("click", function () {
    const narrative = buildNarrative(event, categoryId, eventDate, latitude, longitude);
    pushToast(narrative);
    renderBranches("root");
  });

  miniMarker.setLatLng([latitude, longitude]);
  miniMarker.setStyle({ opacity: 1, fillOpacity: 1 });

  addToTimeline(event);
  highlightTimelineDot(event.id);
  renderBranches("root");
}

let cachedEvents = [];

async function getEvents() {
  try {
    if (cachedEvents.length === 0) {
      const response = await fetch(API_URL);
      const data = await response.json();
      cachedEvents = data.events.filter(event => {
        if (!event.geometry || event.geometry.length === 0) return false;
        const latest = event.geometry[event.geometry.length - 1];
        return latest.type === "Point";
      });
    }

    if (cachedEvents.length === 0) {
      document.getElementById("event-title").textContent = "No events found.";
      return;
    }

    const randomIndex = Math.floor(Math.random() * cachedEvents.length);
    displayEvent(cachedEvents[randomIndex]);

  } catch (error) {
    console.error("Error fetching events:", error);
    document.getElementById("event-title").textContent = "Error fetching events.";
  }
}

document.getElementById("discover-button").addEventListener("click", getEvents);

// ------------- Timeline functionality ---------------
const TIMELINE_DAYS = 30;
let exploredEvents = [];

function addToTimeline(event) {
  if (exploredEvents.some(e => e.id === event.id)) return;
  exploredEvents.push(event);

  const latestGeometry = event.geometry[event.geometry.length - 1];
  const eventDateObj = new Date(latestGeometry.date);
  const eventDateStr = latestGeometry.date.split("T")[0];

  const now = new Date();
  const daysAgo = (now - eventDateObj) / (1000 * 60 * 60 * 24);
  const percent = Math.max(2, Math.min(98, 100 - (daysAgo / TIMELINE_DAYS) * 100));

  const dot = document.createElement("button");
  dot.className = "timeline-dot";
  dot.dataset.eventId = event.id;
  dot.style.left = `${percent}%`;
  dot.title = `${eventDateStr}`;
  dot.addEventListener("click", () => displayEvent(event));

  document.getElementById("timeline-track").appendChild(dot);
}

function highlightTimelineDot(eventId) {
  document.querySelectorAll(".timeline-dot").forEach(dot => {
    dot.classList.toggle("active", dot.dataset.eventId === eventId);
  });
}

// ------------- Interactive Branching Log & Wikipedia ---------------
const causeByCategory = {
  wildfires: "Wildfires typically ignite from lightning or human activity and spread rapidly across dry vegetation under warm, windy conditions.",
  volcanoes: "Volcanic activity occurs when magma, ash, and gases rise through fractures in Earth's crust, often along tectonic plate boundaries.",
  drought: "Drought develops over prolonged periods of below-average precipitation, gradually depleting soil moisture and surface water.",
  dustHaze: "Strong surface winds lift fine mineral dust from arid basins into the atmosphere, carrying plumes thousands of kilometers.",
  floods: "Flooding happens when intense rainfall, rapid snowmelt, or storm surges overwhelm the capacity of local river basins and soils.",
  landslides: "Landslides are triggered when gravity overcomes slope stability—often following heavy rain, earthquakes, or terrain erosion.",
  waterColor: "Shifts in water color from orbit usually signal dense algal blooms, river sediment runoff, or suspended glacial flour."
};

const wikiTopicByCategory = {
  wildfires: "Wildfire",
  volcanoes: "Volcano",
  drought: "Drought",
  dustHaze: "Dust_storm",
  floods: "Flood",
  landslides: "Landslide",
  waterColor: "Algal_bloom"
};

// change map layer and update narrative
function switchLayer(targetName) {
  if (currentLayer === targetName) return;
  if (targetName === "Esri") {
    map.removeLayer(gibsLayer);
    esriLayer.addTo(map);
  } else {
    map.removeLayer(esriLayer);
    gibsLayer.addTo(map);
  }
  currentLayer = targetName;
}

// access Wikipedia summary for a given topic
async function fetchWikiSummary(topic) {
  const loading = pushToast("Fetching background from Wikipedia...");
  try {
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topic)}`);
    const data = await res.json();
    if (data.extract) {
      loading.innerHTML = `<strong>Wikipedia: ${data.title}</strong>${data.extract}`;
    } else {
      loading.textContent = "No Wikipedia summary available for this topic.";
    }
  } catch (err) {
    loading.textContent = "Unable to reach Wikipedia right now.";
  }
}

// branch selector for interactive log messages
function renderBranches(node) {
  const container = document.getElementById("branch-options");
  container.innerHTML = "";

  const otherLayer = currentLayer === "NASA GIBS" ? "Esri" : "NASA GIBS";
  let options = [];

  if (node === "root") {
    if (currentEvent) {
      options.push({
        label: "How to read this view",
        action: () => {
          const tip = currentLayer === "NASA GIBS"
            ? "NASA GIBS updates daily at ~375m resolution—ideal for spotting live smoke, dust, and cloud cover, though zooming in closely looks soft."
            : "Esri shows sharp, multi-year composite terrain—great for craters and rivers, though it won't reflect today's smoke or clouds.";
          pushToast(tip);
          renderBranches("readView");
        }
      });
      options.push({
        label: "What causes this?",
        action: () => {
          const catId = currentEvent.categories[0].id;
          pushToast(causeByCategory[catId] || "Natural Earth processes shape these events across atmosphere, land, and ocean.");
          renderBranches("causes");
        }
      });
    }
    options.push({
      label: "About this satellite",
      action: () => {
        pushToast(satelliteInfo[currentLayer]);
        renderBranches("sensor");
      }
    });
  } else if (node === "readView") {
    options.push({
      label: `Switch to ${otherLayer}`,
      action: () => {
        switchLayer(otherLayer);
        pushToast(`Switched view to <strong>${otherLayer}</strong>. ${otherLayer === "Esri" ? "Zoom in to inspect terrain details." : "Showing daily orbital imagery."}`);
        renderBranches("root");
      }
    });
    options.push({ label: "← Back", action: () => renderBranches("root") });
  } else if (node === "causes") {
    options.push({
      label: "Read Wikipedia background",
      action: async () => {
        const catId = currentEvent.categories[0].id;
        await fetchWikiSummary(wikiTopicByCategory[catId] || "Earth_observation");
        renderBranches("root");
      }
    });
    options.push({ label: "← Back", action: () => renderBranches("root") });
  } else if (node === "sensor") {
    options.push({
      label: "Why daily updates?",
      action: () => {
        pushToast("NOAA-20 orbits Earth roughly 14 times a day in a sun-synchronous orbit, scanning the entire sunlit planet once every 24 hours.");
        renderBranches("root");
      }
    });
    options.push({
      label: `Switch to ${otherLayer}`,
      action: () => {
        switchLayer(otherLayer);
        pushToast(satelliteInfo[otherLayer]);
        renderBranches("root");
      }
    });
    options.push({ label: "← Back", action: () => renderBranches("root") });
  }

  options.forEach(opt => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "branch-btn";
    btn.textContent = opt.label;
    btn.addEventListener("click", opt.action);
    container.appendChild(btn);
  });
}

// initialize the interactive branching log on page load
renderBranches("root");