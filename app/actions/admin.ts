"use server";

import { refresh } from "next/cache";
import { getActor } from "@/lib/auth";
import * as master from "@/lib/master-data";
import { runAction } from "@/lib/respond";
import { idSchema, type LocationInput, type UnitInput, type UserInput } from "@/lib/schemas";

const parseId = (id: number | null) => (id === null ? null : idSchema.parse(id));

export async function saveUnit(id: number | null, payload: UnitInput) {
  return runAction(async () => {
    await master.saveUnit(await getActor(), parseId(id), payload);
    refresh();
  });
}

export async function saveLocation(id: number | null, payload: LocationInput) {
  return runAction(async () => {
    await master.saveLocation(await getActor(), parseId(id), payload);
    refresh();
  });
}

export async function saveUser(id: number | null, payload: UserInput) {
  return runAction(async () => {
    await master.saveUser(await getActor(), parseId(id), payload);
    refresh();
  });
}
