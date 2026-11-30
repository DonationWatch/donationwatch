import { promptCountries } from "../utils";
import { generateOgImages } from "./generate-images";

const countries = await promptCountries("What country to generate images for?");

await generateOgImages({ countries });
