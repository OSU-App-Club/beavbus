import { useEffect, useState } from "react";
const BASE_URL = "https://osushuttles.com";
const CTS_BASE_URL = "https://beavbus-eke9ffaccpd9bmdg.westus3-01.azurewebsites.net";

const decodePolyline = (encoded: string) => {
    let index = 0, len = encoded.length;
    let lat = 0, lng = 0;
    const points = [];

    while (index < len) {
        let b, shift = 0, result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        lat += (result & 1) ? ~(result >> 1) : (result >> 1);

        shift = 0;
        result = 0;
        do {
            b = encoded.charCodeAt(index++) - 63;
            result |= (b & 0x1f) << shift;
            shift += 5;
        } while (b >= 0x20);
        lng += (result & 1) ? ~(result >> 1) : (result >> 1);

        points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
    }
    return points;
};

export interface Stop {
    StopID: number;
    Latitude: number;
    Longitude: number;
    Description: string;
    Bearing: number;
    RoutesThatStopHere: number[];
    SecondsAtStop: number;
    SecondsToNextStop: number;
    SignVerbiage: string;
}

interface Route {
    Description: string;
    ETATypeID: number;
    MapLatitude: number;
    MapLongitude: number;
    MapLineColor: string;
    StopTimesPDFLink: string;
    Stops: Stop[];
    EncodedPolyline: string;
    linePoints?: { latitude: number; longitude: number }[];
}

interface Vehicle {
    VehicleID: number;
    RouteID: number;
    Seconds: number;
    Name: string;
    GroundSpeed: number;
    IsDelayed: boolean;
    IsOnRoute: boolean;
    Latitude: number;
    Longitude: number;
    FromService: string;
}

interface RoutesResult {
    routes: Route[] | null;
    error: string | null;
    loading: boolean;
    refresh: () => Promise<void>;
}

interface StopsResult {
    stops: Stop[];
    error: string | null;
    loading: boolean;
    refresh: () => Promise<void>;
}

export function getCTSBusRoutes(): RoutesResult {
    const [routes, setRoutes] = useState<Route[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getCTSBusRoutes = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await fetch(
                "https://corvallisbuswest.azurewebsites.net/api/static/",
            );
            if (!response.ok) {
              throw new Error(`CTS routes failed to fetch, response status: ${response.status}`);
            }
          
            let data;
          
            try {
              data = await response.json();
            } catch (err) {
              throw new Error('CTS routes response not valid JSON')
            }
          
          const parsedRoutes: Route[] = [];
          const routesObj = data.routes;
          try {
            for (const key in routesObj) {
              if (routesObj.hasOwnProperty(key)) {
                const rawRoute = routesObj[key];

                const route: Route = {
                  Description: `Route ${rawRoute.routeNo}`,
                  ETATypeID: parseInt(rawRoute.routeNo, 10) || 0,
                  MapLatitude: 0,
                  MapLongitude: 0,
                  MapLineColor: `#${rawRoute.color}`,
                  StopTimesPDFLink: rawRoute.url,
                  Stops: [],
                  EncodedPolyline: rawRoute.polyline,
                  linePoints: rawRoute.polyline
                    ? decodePolyline(rawRoute.polyline)
                    : [],
                };

                parsedRoutes.push(route);
              }
            }
          } catch (err) {
              throw new Error(`CTS routes failed to parse JSON: ${err instanceof Error ? err.message : err}`);
          }
            setRoutes(parsedRoutes);
        } catch (err) { 
            setError(
                err instanceof Error ? err.message : "Failed to get location",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getCTSBusRoutes();
    }, []);

    return {
        routes,
        error,
        loading,
        refresh: getCTSBusRoutes,
    };
}

export function getBeavBusRoutes(): RoutesResult {
    const [routes, setRoutes] = useState<Route[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getBeavBusRoutes = async () => {
        try {
            setLoading(true);
            setError(null);

            const res = await fetch(
                `${BASE_URL}/Services/JSONPRelay.svc/GetRoutesForMapWithScheduleWithEncodedLine?apiKey=${process.env.EXPO_PUBLIC_BEAV_BUS_API_KEY}`,
            );
          
            if (!res.ok) {
                throw new Error(`Beavbus Routes failed to fetch, response status: ${res.status}`);
            }
  
            let data: Route[];
            try {
                data = await res.json();
            } catch (err) {
                throw new Error(`Beavbus routes response not valid JSON`);
            }
          
            let routesWithLines;
            try {
               routesWithLines = data.map((route) => ({
                ...route,
                linePoints: route.EncodedPolyline
                  ? decodePolyline(route.EncodedPolyline)
                  : [],
              }));
            } catch (err) {
                throw new Error(`Beavbus failed to parse JSON: ${err instanceof Error ? err.message : err}`);
            }
          
            setRoutes(routesWithLines);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to get location",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getBeavBusRoutes();
    }, []);

    return {
        routes,
        error,
        loading,
        refresh: getBeavBusRoutes,
    };
}

interface BeavBusVehiclePositionsResult {
    vehicles: Vehicle[] | null;
    error: string | null;
    loading: boolean;
    refresh: () => Promise<void>;
}

export function getBeavBusVehiclePositions(): BeavBusVehiclePositionsResult {
    const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getBeavBusVehiclePositions = async () => {
        try {
            setLoading(true);
            setError(null);

            const res = await fetch(
                `${BASE_URL}/Services/JSONPRelay.svc/GetMapVehiclePoints?apiKey=${process.env.EXPO_PUBLIC_BEAV_BUS_API_KEY}`,
            );
          
            if (!res.ok) {
                throw new Error(`BeavBus Vehicle locations failed to fetch, status: ${res.status}`);
            }
          
            let data: Vehicle[]
            try {
                data = await res.json();
            } catch (err) {
                throw new Error(`BeavBus Vehicle locations not valid JSON`);
            }
            setVehicles(data);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to get location",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getBeavBusVehiclePositions();
    }, []);

    return {
        vehicles,
        error,
        loading,
        refresh: getBeavBusVehiclePositions,
    };
}

interface CTSVehiclePositionsResult {
    vehicles: Vehicle[] | null;
    error: string | null;
    loading: boolean;
    refresh: () => Promise<void>;
}

export function getCTSVehiclePositions(): CTSVehiclePositionsResult {
    const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getCTSVehiclePositions = async () => {
        try {
            setLoading(true);
            setError(null);

            const res = await fetch(
                `${CTS_BASE_URL}/api/positions`,
            );
          
            if (!res.ok) {
                throw new Error(`CTS Vehicle Positions failed to fetch, response status: ${res.status}`);
            }

            let d; 
            try {
              d = await res.json();
            } catch (err) {
              throw new Error(`CTS Vehicle positions not valid JSON`);
            }
            let data: Vehicle[] = []; 
            try {
              for (const bus of d) {
                let v: Vehicle = {
                  VehicleID: +bus.id,
                  RouteID: bus.label,
                  Seconds: 0,
                  Name: "",
                  GroundSpeed: bus.speed,
                  IsDelayed: false,
                  IsOnRoute: false,
                  Latitude: bus.latitude,
                  Longitude: bus.longitude,
                  FromService: "CTS"
                }
                data.push(v);
              }
            } catch (err) {
              throw new Error(`CTS Vehicle postions failed to parse: ${err instanceof Error ? err.message : err}`);
            }
            setVehicles(data);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to get location",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getCTSVehiclePositions();
    }, []);

    return {
        vehicles,
        error,
        loading,
        refresh: getCTSVehiclePositions,
    };
}

export function getCTSBusStops(): StopsResult {
    const [stops, setStops] = useState<Stop[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const getStops = async () => {
        try {
            setLoading(true);
            setError(null);

            const res = await fetch(
                "https://corvallisbuswest.azurewebsites.net/api/static/",
            );

            const d = await res.json();
            const stopObj = d.stops;
            const data: Stop[] = [];

            for (const key in stopObj) {
                const rawStop = stopObj[key];

                const stop: Stop = {
                    Description: `Route ${rawStop.id}`,
                    Latitude: rawStop.lat,
                    Longitude: rawStop.lng,
                    StopID: rawStop.id,
                    Bearing: rawStop.bearing,
                    SecondsAtStop: 0,
                    SecondsToNextStop: 0,
                    RoutesThatStopHere: rawStop.routeNames,
                    SignVerbiage: rawStop.name,
                };

                data.push(stop);
            }

            setStops(data);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to get CTS Stops",
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        getStops();
    }, []);

    return {
        stops,
        error,
        loading,
        refresh: getStops,
    };
}

export function getBusRoutes(): RoutesResult {
    const ctsRoutes = getCTSBusRoutes();
    const beavBusRoutes = getBeavBusRoutes();

    let routes: Route[] = [];
    if (ctsRoutes.routes) {
        routes = routes.concat(ctsRoutes.routes);
    }
    if (beavBusRoutes.routes) {
        routes = routes.concat(beavBusRoutes.routes);
    }

    return {
        routes: routes,
        error: "",
        loading: false,
        refresh: async () => {
            ctsRoutes.refresh();
            beavBusRoutes.refresh();
            return;
        },
    };
}

export function getBusStops(): StopsResult {
    const ctsStops = getCTSBusStops();
    // const beavBusStops = getBeavBusRoutes();

    let stops: Stop[] = [];
    if (ctsStops.stops) {
        stops = stops.concat(ctsStops.stops);
    }
    // if (beavBusStops.stops)
    //     routes = routes.concat(beavBusStops.stops)

    return {
        stops: stops,
        error: "",
        loading: false,
        refresh: async () => {
            ctsStops.refresh();
            // beavBusRoutes.refresh();
            return;
        },
    };
}
