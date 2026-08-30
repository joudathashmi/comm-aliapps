import { ownClient } from './ownClient';

// Drop-in replacement for the Base44 SDK client.
// UI code keeps calling `base44.entities.*` / `base44.auth.*` / `base44.functions.invoke`.
export const base44 = ownClient;
