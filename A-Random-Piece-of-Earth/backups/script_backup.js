// // NASA EONET API
// const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open";
// const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20&days=20";
const API_URL = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=30&days=30&category=wildfires,volcanoes,drought,dustHaze,floods,landslides,waterColor";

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

// // sentinel-2 service endpoints id
// const realtimeSentinelLayer = L.tileLayer.wms(
//   `https://sh.dataspace.copernicus.eu/ogc/wms/${INSTANCE_ID}`,
//   {
//     layers: "TRUE_COLOR",
//     format: "image/jpeg",
//     time: "2026-11-01/2026-12-08", 
//     maxcc: 20, 
//     attribution: "&copy; Copernicus Sentinel data"
//   }
// );

const baseMaps = {
  "NASA GIBS": gibsLayer,
  "Esri": esriLayer,
  // "Sentinel-2": realtimeSentinelLayer,
};
L.control.layers(baseMaps).addTo(map);


let marker;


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

// cache events to avoid repeated API calls
let cachedEvents = [];
async function getEvents() {
  try{
    if (cachedEvents.length === 0){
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
    //console.log(randomEvent);

    const category = randomEvent.categories[0].title;
    const categoryId = randomEvent.categories[0].id;
    const latestGeometry = randomEvent.geometry[randomEvent.geometry.length - 1];
    const date = latestGeometry.date;
    const eventDate = date.split("T")[0]; // get yyyy-mm-dd format for GIBS layer time parameter
    const coordinates = latestGeometry.coordinates;
    const longitude = coordinates[0];
    const latitude = coordinates[1];

    document.getElementById("event-title").textContent = randomEvent.title;
    document.getElementById("event-details").textContent = `${category} | ${eventDate} | ${latitude}, ${longitude}`;
    
    // update the GIBS layer with the event date
    // and zoom to the event location with appropriate level
    gibsLayer.options.time = eventDate;
    gibsLayer.redraw();
    const targetZoom = zoomByCategory[categoryId] || 8;
    map.setView([latitude, longitude], targetZoom);

    if (marker) {map.removeLayer(marker);}
    marker = L.marker([latitude, longitude]).addTo(map);

  } catch (error) {
  console.error("Error fetching events:", error);
  document.getElementById("event-title").textContent = "Error fetching events.";
  }
}

// button interaction
const discoverButton = document.getElementById("discover-button");

// discoverButton.addEventListener("click", function () {
//   console.log("Let's discover something!");
// });

discoverButton.addEventListener("click", function () {
  getEvents();
});