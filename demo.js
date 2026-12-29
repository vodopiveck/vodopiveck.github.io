// Made by build-demo.js. Do not edit.
const demoCars = [
  {
    "id": 7,
    "status": "available",
    "featured": true,
    "brand": "Porsche",
    "model": "911 GT3",
    "year": 2018,
    "price": 164900,
    "mileage": 14000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Coupé",
    "color": "White",
    "drivetrain": "Rear-wheel drive",
    "engine": "4.0 L flat-six",
    "power": 500,
    "acceleration": 3.4,
    "description": "A 4.0-litre flat-six that revs to 9,000 rpm, rear-wheel drive and very little between you and the road. The 911 that enthusiasts ask for by name.",
    "equipment": [
      "Centre-lock wheels",
      "Rear-axle steering",
      "Fixed rear wing",
      "Sport exhaust"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e"
    ]
  },
  {
    "id": 6,
    "status": "available",
    "featured": false,
    "brand": "BMW",
    "model": "M4 Competition",
    "year": 2023,
    "price": 82900,
    "mileage": 12000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Coupé",
    "color": "Red",
    "drivetrain": "Rear-wheel drive",
    "engine": "3.0 L twin-turbo inline-six",
    "power": 510,
    "acceleration": 3.9,
    "description": "The current-shape M4 in bright red over black wheels, with the Competition engine and automatic gearbox.",
    "equipment": [
      "Carbon roof",
      "Black alloy wheels",
      "Adaptive M suspension",
      "Parking assistant"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1617531653332-bd46c24f2068"
    ]
  },
  {
    "id": 5,
    "status": "available",
    "featured": false,
    "brand": "Mercedes-AMG",
    "model": "GT R",
    "year": 2018,
    "price": 139900,
    "mileage": 21000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Coupé",
    "color": "Matt grey",
    "drivetrain": "Rear-wheel drive",
    "engine": "4.0 L twin-turbo V8",
    "power": 585,
    "acceleration": 3.6,
    "description": "AMG's track-focused coupé, finished in matt grey with yellow accents and yellow brake calipers.",
    "equipment": [
      "Rear-wheel steering",
      "Fixed rear wing",
      "Adjustable traction control",
      "Yellow brake calipers"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8"
    ]
  },
  {
    "id": 4,
    "status": "available",
    "featured": false,
    "brand": "Audi",
    "model": "R8 V10",
    "year": 2017,
    "price": 118900,
    "mileage": 32000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Coupé",
    "color": "Grey",
    "drivetrain": "All-wheel drive",
    "engine": "5.2 L V10",
    "power": 540,
    "acceleration": 3.5,
    "description": "A naturally aspirated V10 mounted behind the seats, in a car you can comfortably drive every day.",
    "equipment": [
      "Virtual cockpit",
      "LED headlights",
      "Bronze alloy wheels",
      "Magnetic ride"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a"
    ]
  },
  {
    "id": 3,
    "status": "reserved",
    "featured": false,
    "brand": "Porsche",
    "model": "Panamera Turbo",
    "year": 2018,
    "price": 84900,
    "mileage": 61000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Saloon",
    "color": "Black",
    "drivetrain": "All-wheel drive",
    "engine": "4.0 L twin-turbo V8",
    "power": 550,
    "acceleration": 3.8,
    "description": "Four proper seats, a low driving position and a V8. Built for crossing countries in a day.",
    "equipment": [
      "Panoramic roof",
      "Adaptive air suspension",
      "Extending rear spoiler",
      "Heated front seats"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1503376780353-7e6692767b70"
    ]
  },
  {
    "id": 2,
    "status": "available",
    "featured": false,
    "brand": "Audi",
    "model": "RS6 Avant",
    "year": 2016,
    "price": 62500,
    "mileage": 78000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Estate",
    "color": "Black",
    "drivetrain": "All-wheel drive",
    "engine": "4.0 L twin-turbo V8",
    "power": 560,
    "acceleration": 3.9,
    "description": "The estate that embarrasses sports cars. Black on black, with the space for a family and a dog.",
    "equipment": [
      "LED headlights",
      "RS sport seats",
      "Rear-view camera",
      "Air suspension"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6"
    ]
  },
  {
    "id": 1,
    "status": "available",
    "featured": false,
    "brand": "BMW",
    "model": "M5",
    "year": 2018,
    "price": 68900,
    "mileage": 54000,
    "fuel": "Petrol",
    "transmission": "Automatic",
    "body": "Saloon",
    "color": "White",
    "drivetrain": "All-wheel drive",
    "engine": "4.4 L twin-turbo V8",
    "power": 600,
    "acceleration": 3.4,
    "description": "A full-size saloon with supercar pace. All-wheel drive makes the power usable all year, and there is still room for five and their luggage.",
    "equipment": [
      "Head-up display",
      "Heated front seats",
      "Adaptive suspension",
      "Bronze alloy wheels"
    ],
    "photos": [
      "https://images.unsplash.com/photo-1555215695-3004980ad54e"
    ]
  }
];

const realFetch = window.fetch;
window.fetch = async (url, options) => {
  if (!String(url).startsWith("/api/")) return realFetch(url, options);
  const id = String(url).match(/^\/api\/cars\/(\d+)$/)?.[1];
  const result = url === "/api/cars" ? demoCars : demoCars.find(car => car.id === Number(id));
  return Response.json(result ?? { error: "Not available in the demo" }, { status: result ? 200 : 404 });
};
