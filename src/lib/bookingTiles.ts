import SuvImg from "@/assets/vehicles/suv.png";
import CargoVanImg from "@/assets/vehicles/cargo-van.png";
import PickupImg from "@/assets/vehicles/pickup.png";
import BoxTruckImg from "@/assets/vehicles/box-truck.png";
import MovingTruckImg from "@/assets/vehicles/moving-truck.png";
import { calculateMovePrice, VEHICLE_FLEET, type MoveType } from "@/lib/movingEngine";

export interface VehicleTile {
  name: string;
  capacity: string;
  eta: string;
  image: string;
  isSuv?: boolean;
  /** Matching entry in VEHICLE_FLEET (used for pricing). */
  fleetName?: string;
}

export const VEHICLE_TILES: VehicleTile[] = [
  { name: "SUV", capacity: "Bags · flat items", eta: "3 min away", image: SuvImg, isSuv: true },
  { name: "Pickup", capacity: "Studio · 3,000 lb", eta: "6 min away", image: PickupImg, fleetName: "12ft Cube Van" },
  { name: "Van", capacity: "1–2 rooms · 2,000 lb", eta: "5 min away", image: CargoVanImg, fleetName: "Cargo Van" },
  { name: "16ft Truck", capacity: "1 bedroom · 4,500 lb", eta: "8 min away", image: BoxTruckImg, fleetName: "16ft Truck" },
  { name: "26ft Truck", capacity: "3+ bedrooms · 10,000 lb", eta: "12 min away", image: MovingTruckImg, fleetName: "26ft Truck" },
];


export const fleetForTile = (tile: VehicleTile) =>
  VEHICLE_FLEET.find((v) => v.name === tile.fleetName);

export const priceForTile = (tile: VehicleTile, distanceKm: number, moveType: MoveType): number => {
  if (tile.isSuv) {
    const q = calculateMovePrice({ items: [], moveType, distanceKm, vehicleSelection: "suv" });
    return q.finalPrice;
  }
  const vehicle = fleetForTile(tile);
  if (!vehicle) return 0;
  const q = calculateMovePrice({
    items: [{ id: -1, item_name: vehicle.name, cubic_feet: vehicle.maxVolumeCuFt * 0.7, weight_lbs: vehicle.maxWeightLbs * 0.7, quantity: 1 }],
    moveType,
    distanceKm,
    vehicleSelection: "auto",
  });
  return q.finalPrice;
};


