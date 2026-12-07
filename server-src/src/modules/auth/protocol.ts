import { defineCodec, EmptyCodec } from '../../protocol/codec.js';

export interface AskLogin {
  readonly account: string;
  readonly timestamp: number;
  readonly authKey: string;
  readonly lang: string;
  readonly region: string;
  readonly userIp: string;
  readonly pfJson: string;
}

export const CG_ASK_LOGIN = defineCodec<AskLogin>(
  62,
  reader => ({
    account: reader.readString(128),
    timestamp: reader.readI32(),
    authKey: reader.readString(4096),
    lang: reader.readString(32),
    region: reader.readString(32),
    userIp: reader.readString(128),
    pfJson: reader.readString(16_384),
  }),
  (writer, value) => {
    writer.writeString(value.account).writeI32(value.timestamp)
      .writeString(value.authKey).writeString(value.lang)
      .writeString(value.region).writeString(value.userIp)
      .writeString(value.pfJson);
  },
);

export const CG_HEART_BEAT = new EmptyCodec(213);
export const CG_ASK_DISCONNECT = new EmptyCodec(61);

export interface HeartBeatResponse {
  readonly serverTime: number;
}

export const GC_HEART_BEAT = defineCodec<HeartBeatResponse>(
  772,
  reader => ({ serverTime: reader.readI32() }),
  (writer, value) => { writer.writeI32(value.serverTime); },
);

export { DISCONNECT_CODE, GC_DISCONNECT, type DisconnectNotice } from '../../protocol/system.js';
