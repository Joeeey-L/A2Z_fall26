// // NASA EONET API
// const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open";
// const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20&days=20";
const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300&days=30&category=wildfires,volcanoes,drought,dustHaze,floods,landslides,waterColor";
// add filters



// Map
const map = L.map("map").setView([20, 0], 2);

// const GIBS_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/2024-01-01/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg"; // SNPP is retired
// const GIBS_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/2024-01-01/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg"; // NOAA20 is active
const ESRI_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const gibsLayer = L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/{time}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", {
  attribution: "NASA GIBS",
  time:"2026-12-07", //default date yesterday
  maxNativeZoom: 9,
  maxZoom: 18
}).addTo(map);
const esriLayer = L.tileLayer(ESRI_URL, { attribution: "Tiles &copy; Esri", maxZoom: 18 });

const baseMaps = {
  "NASA GIBS": gibsLayer,
  "Esri": esriLayer,
  // "Sentinel-2": realtimeSentinelLayer,
};
L.control.layers(baseMaps).addTo(map);


let marker;


// ------------- Paragraphs and narrative ---------------
// layer info
const satelliteInfo = {
  "NASA GIBS": "<strong>NASA GIBS (NOAA-20 VIIRS)</strong>: A polar-orbiting satellite circling Earth from pole to pole at ~824 km altitude. It stitches together a complete daytime global image every 24 hours—ideal for tracking smoke, dust plumes, and daily changes.",
  "Esri": "<strong>Esri World Imagery</strong>: A high-resolution global mosaic combining commercial satellite and aerial photography from recent years. Best for zooming in to inspect terrain details like craters, rivers, and landslide scars."
};

// function updateSatelliteInfo(layerName) {
//   const infoBox = document.getElementById("satellite-info");
//   infoBox.innerHTML = satelliteInfo[layerName] || "";
// }
function updateSatelliteInfo(layerName) {
  pushToast(satelliteInfo[layerName]);
}

map.on("baselayerchange", function (e) {
  updateSatelliteInfo(e.name);
});

function pushToast(htmlContent) {
  if (!htmlContent) return;
  const stack = document.getElementById("toast-stack");

  const item = document.createElement("div");
  item.className = "toast glass";
  item.innerHTML = htmlContent;
  stack.appendChild(item);

  while (stack.children.length > 3) {
    stack.removeChild(stack.firstElementChild);
  }
}
// default to showing NASA GIBS info on page load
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
// zoom scale by category
const zoomByCategory = {
  dustHaze: 5,
  waterColor: 6,
  drought: 6,
  floods: 8,
  wildfires: 9,
  volcanoes: 10,
  landslides: 12
};

// initialize the minimap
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

  // document.getElementById("event-narrative").textContent = "";

  // marker.on("click", function () {
  //   const narrative = buildNarrative(event, categoryId, eventDate, latitude, longitude);
  //   document.getElementById("event-narrative").textContent = narrative;
  // });

  marker.on("click", function () {
    const narrative = buildNarrative(event, categoryId, eventDate, latitude, longitude);
    pushToast(narrative);
  });

  miniMarker.setLatLng([latitude, longitude]);
  miniMarker.setStyle({ opacity: 1, fillOpacity: 1 });

  // record the event in the timeline
  addToTimeline(event);
  highlightTimelineDot(event.id);
}

// cache events to avoid repeated API calls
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
    const randomEvent = cachedEvents[randomIndex];

    displayEvent(randomEvent);

  } catch (error) {
    console.error("Error fetching events:", error);
    document.getElementById("event-title").textContent = "Error fetching events.";
  }
}

// button interaction
const discoverButton = document.getElementById("discover-button");

discoverButton.addEventListener("click", function () {
  getEvents();
});



// ------------- Timeline functionality ---------------

const TIMELINE_DAYS = 30;
let exploredEvents = []; // reset when the page is refreshed

function addToTimeline(event) {
  if (exploredEvents.some(e => e.id === event.id)) return;
  exploredEvents.push(event);

  const latestGeometry = event.geometry[event.geometry.length - 1];
  const eventDateObj = new Date(latestGeometry.date);
  const eventDateStr = latestGeometry.date.split("T")[0];

  // calculate the position of the dot on the timeline 
  // based on how many days ago the event occurred
  const now = new Date();
  const daysAgo = (now - eventDateObj) / (1000 * 60 * 60 * 24);
  const percent = Math.max(2, Math.min(98, 100 - (daysAgo / TIMELINE_DAYS) * 100));

  const dot = document.createElement("button");
  dot.className = "timeline-dot";
  dot.dataset.eventId = event.id;
  dot.style.left = `${percent}%`;
  dot.title = `${eventDateStr}`; // clue for the user about the date of the event
  dot.addEventListener("click", function () {
    displayEvent(event);
  });

  document.getElementById("timeline-track").appendChild(dot);
}

// highlight the current event on the timeline
function highlightTimelineDot(eventId) {
  document.querySelectorAll(".timeline-dot").forEach(dot => {
    dot.classList.toggle("active", dot.dataset.eventId === eventId);
  });
}