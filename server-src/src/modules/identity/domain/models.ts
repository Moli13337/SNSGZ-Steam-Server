export interface Account {
  readonly id: number;
  readonly externalId: string;
  readonly createdAt: number;
}

export interface Role {
  readonly id: string;
  readonly accountId: number;
  readonly serverId: number;
  name: string;
  sex: number;
  level: number;
  exp: number;
  combatPower: number;
  headId: number;
  headFrameId: number;
  titleId: number;
  titleName: string;
  bodyId: number;
  vipLevel: number;
  guideState: number;
  birthdayYear: number;
  birthdayMonth: number;
  birthdayDay: number;
  readonly createdAt: number;
  updatedAt: number;
  lastLoginAt: number;
  attributes: Record<number, number>;
}

export interface CreateRoleInput {
  readonly accountId: number;
  readonly serverId: number;
  readonly name: string;
  readonly sex: number;
  readonly now: number;
  readonly appearance?: {
    readonly headId: number;
    readonly headFrameId: number;
    readonly bodyId: number;
    readonly titleId?: number;
    readonly titleName?: string;
  };
  readonly initialAttributes: Readonly<Record<number, number>>;
}
