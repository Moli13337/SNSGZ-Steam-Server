import { defineCodec } from '../../protocol/codec.js';

export interface GuideStepNet {
  id: number;
  conditions: string;
  behavior: string;
  sound: number;
  dialog: number;
  content: string;
  handid: number;
  zhiyin: number;
  heroLhID: string;
  skip: number;
}

export const GC_GUIDE_STEP = defineCodec<GuideStepNet[]>(
  771,
  reader => reader.readArray(r => ({
    id: r.readI32(),
    conditions: r.readString(),
    behavior: r.readString(),
    sound: r.readI32(),
    dialog: r.readU8(),
    content: r.readString(),
    handid: r.readI32(),
    zhiyin: r.readU8(),
    heroLhID: r.readString(),
    skip: r.readU8(),
  })),
  (writer, steps) => writer.writeArray(steps, (w, step) => {
    w.writeI32(step.id).writeString(step.conditions).writeString(step.behavior)
      .writeI32(step.sound).writeU8(step.dialog).writeString(step.content)
      .writeI32(step.handid).writeU8(step.zhiyin).writeString(step.heroLhID).writeU8(step.skip);
  }),
);

export function createRoleGuideStep(): GuideStepNet {
  return {
    id: 1007,
    conditions: JSON.stringify([['inCity', []]]),
    behavior: JSON.stringify(['changeName', ['1007']]),
    sound: 0,
    dialog: 0,
    content: '',
    handid: 0,
    zhiyin: 0,
    heroLhID: '',
    skip: 1,
  };
}
