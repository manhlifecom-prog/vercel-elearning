import { activateWorkshopMaterialAccess } from "@/lib/workshop-materials";
import { workshopMaterialMutation } from "../_shared";

export const preferredRegion = "sin1";
export async function POST(request: Request) { return workshopMaterialMutation(request, activateWorkshopMaterialAccess); }
