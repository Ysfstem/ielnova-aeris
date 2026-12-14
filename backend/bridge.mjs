import { getWeatherBatch, parseWeather } from "../moduller/hava72/weather.mjs";
import { readFileSync } from "node:fs";
const read = (name) =>
  JSON.parse(readFileSync("moduller/hava72/" + name + ".json", "utf8"));
const points = read("points").map(([_, x, y]) => [x, y]);
const { reference: r, cells, ids } = read("snapshot");
console.log(
  JSON.stringify(
    process.argv[2] === "live"
      ? await getWeatherBatch(points)
      : points.map((p, i) => {
          const [latitude, longitude, precipitation] = cells[ids[i]];
          return parseWeather(
            {
              latitude,
              longitude,
              hourly_units: { time: "unixtime", precipitation: "mm" },
              hourly: {
                precipitation,
                time: Array.from(
                  { length: 145 },
                  (_, j) => r + (j - 72) * 3600,
                ),
              },
            },
            p,
            r,
          );
        }),
  ),
);
