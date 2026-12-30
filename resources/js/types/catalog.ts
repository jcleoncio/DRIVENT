export type CatalogFilters = {
    search: string;
    category_id: string;
    transmission: string;
    seats: string;
    min_price: string;
    max_price: string;
    pickup_at: string;
    return_at: string;
};

export type PublicVehicle = {
    id: number;
    name: string;
    make: string;
    model: string;
    year: number;
    color: string | null;
    seats: number;
    transmission: 'automatic' | 'manual';
    current_mileage?: number;
    daily_rate: string;
    security_deposit: string;
    category: { id: number; name: string };
    photos: { id: number; url: string; alt_text: string | null; sort_order: number }[];
};
