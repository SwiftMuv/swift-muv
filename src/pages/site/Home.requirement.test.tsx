import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./Home";

const mocks = vi.hoisted(() => ({ position: vi.fn(), geocode: vi.fn() }));
vi.mock("@/lib/locationPermission", () => ({ getCurrentPositionSafe: mocks.position }));
vi.mock("@/hooks/useGoogleMaps", () => ({
  loadGoogleMaps: async () => ({ maps: { Geocoder: class { geocode = mocks.geocode; } } }),
}));
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ lang: "en", formatCurrency: (value: number) => `$${value}` }) }));

function openHome() {
  render(<MemoryRouter><Routes><Route path="/" element={<Home />} /><Route path="/book" element={<p>Booking destination</p>} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  sessionStorage.clear();
  mocks.position.mockResolvedValue({ lat: 43.6532, lng: -79.3832 });
  mocks.geocode.mockResolvedValue({ results: [{ formatted_address: "100 Queen St W, Toronto" }] });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("The public website uses current location as an editable pickup point", () => {
  it("A visitor's current location fills the pickup address without signing in", async () => {
    openHome();
    await waitFor(() => expect(screen.getByLabelText("Pickup address")).toHaveValue("100 Queen St W, Toronto"));
  });

  it("A visitor keeps valid pickup coordinates when street address lookup fails", async () => {
    mocks.geocode.mockRejectedValue(new Error("Address lookup unavailable"));
    openHome();
    await waitFor(() => expect(screen.getByLabelText("Pickup address")).toHaveValue("43.653200, -79.383200"));
  });

  it("A visitor's typed pickup is not overwritten when current location arrives later", async () => {
    let resolvePosition: (value: { lat: number; lng: number }) => void = () => {};
    mocks.position.mockReturnValue(new Promise((resolve) => { resolvePosition = resolve; }));
    openHome();
    fireEvent.change(screen.getByLabelText("Pickup address"), { target: { value: "12 Front St" } });
    await act(async () => { resolvePosition({ lat: 43.6532, lng: -79.3832 }); });
    expect(screen.getByLabelText("Pickup address")).toHaveValue("12 Front St");
  });

  it("A visitor's edited pickup survives a delayed street address lookup and reaches booking", async () => {
    let resolveAddress: (value: unknown) => void = () => {};
    mocks.geocode.mockReturnValue(new Promise((resolve) => { resolveAddress = resolve; }));
    openHome();
    await waitFor(() => expect(screen.getByLabelText("Pickup address")).toHaveValue("43.653200, -79.383200"));
    fireEvent.change(screen.getByLabelText("Pickup address"), { target: { value: "12 Front St" } });
    await act(async () => { resolveAddress({ results: [{ formatted_address: "100 Queen St W, Toronto" }] }); });
    expect(screen.getByLabelText("Pickup address")).toHaveValue("12 Front St");
    fireEvent.change(screen.getByLabelText("Drop-off address"), { target: { value: "40 King St" } });
    fireEvent.click(screen.getByRole("button", { name: "See Instant Price" }));
    expect(screen.getByText("Booking destination")).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem("swiftmuv_quote_prefill") ?? "{}")).toMatchObject({ pickup: "12 Front St", dropoff: "40 King St" });
  });

  it("A visitor who denies location access can still enter a pickup manually", async () => {
    mocks.position.mockResolvedValue(null);
    openHome();
    await act(async () => {});
    fireEvent.change(screen.getByLabelText("Pickup address"), { target: { value: "12 Front St" } });
    expect(screen.getByLabelText("Pickup address")).toHaveValue("12 Front St");
  });
});