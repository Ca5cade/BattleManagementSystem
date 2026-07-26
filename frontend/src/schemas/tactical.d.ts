import * as $protobuf from "protobufjs";
import Long = require("long");
/** Namespace tactical. */
export namespace tactical {

    /** Properties of a CoordinateHistory. */
    interface ICoordinateHistory {

        /** CoordinateHistory lat */
        lat?: (number|null);

        /** CoordinateHistory lon */
        lon?: (number|null);
    }

    /** Represents a CoordinateHistory. */
    class CoordinateHistory implements ICoordinateHistory {

        /**
         * Constructs a new CoordinateHistory.
         * @param [properties] Properties to set
         */
        constructor(properties?: tactical.ICoordinateHistory);

        /** CoordinateHistory lat. */
        public lat: number;

        /** CoordinateHistory lon. */
        public lon: number;

        /**
         * Creates a new CoordinateHistory instance using the specified properties.
         * @param [properties] Properties to set
         * @returns CoordinateHistory instance
         */
        public static create(properties?: tactical.ICoordinateHistory): tactical.CoordinateHistory;

        /**
         * Encodes the specified CoordinateHistory message. Does not implicitly {@link tactical.CoordinateHistory.verify|verify} messages.
         * @param message CoordinateHistory message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: tactical.ICoordinateHistory, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified CoordinateHistory message, length delimited. Does not implicitly {@link tactical.CoordinateHistory.verify|verify} messages.
         * @param message CoordinateHistory message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: tactical.ICoordinateHistory, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a CoordinateHistory message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns CoordinateHistory
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): tactical.CoordinateHistory;

        /**
         * Decodes a CoordinateHistory message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns CoordinateHistory
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): tactical.CoordinateHistory;

        /**
         * Verifies a CoordinateHistory message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a CoordinateHistory message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns CoordinateHistory
         */
        public static fromObject(object: { [k: string]: any }): tactical.CoordinateHistory;

        /**
         * Creates a plain object from a CoordinateHistory message. Also converts values to other types if specified.
         * @param message CoordinateHistory
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: tactical.CoordinateHistory, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this CoordinateHistory to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for CoordinateHistory
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a TacticalMarker. */
    interface ITacticalMarker {

        /** TacticalMarker id */
        id?: (string|null);

        /** TacticalMarker lat */
        lat?: (number|null);

        /** TacticalMarker lon */
        lon?: (number|null);

        /** TacticalMarker alt */
        alt?: (number|null);

        /** TacticalMarker sidc */
        sidc?: (string|null);

        /** TacticalMarker timestamp */
        timestamp?: (number|Long|null);

        /** TacticalMarker history */
        history?: (tactical.ICoordinateHistory[]|null);
    }

    /** Represents a TacticalMarker. */
    class TacticalMarker implements ITacticalMarker {

        /**
         * Constructs a new TacticalMarker.
         * @param [properties] Properties to set
         */
        constructor(properties?: tactical.ITacticalMarker);

        /** TacticalMarker id. */
        public id: string;

        /** TacticalMarker lat. */
        public lat: number;

        /** TacticalMarker lon. */
        public lon: number;

        /** TacticalMarker alt. */
        public alt: number;

        /** TacticalMarker sidc. */
        public sidc: string;

        /** TacticalMarker timestamp. */
        public timestamp: (number|Long);

        /** TacticalMarker history. */
        public history: tactical.ICoordinateHistory[];

        /**
         * Creates a new TacticalMarker instance using the specified properties.
         * @param [properties] Properties to set
         * @returns TacticalMarker instance
         */
        public static create(properties?: tactical.ITacticalMarker): tactical.TacticalMarker;

        /**
         * Encodes the specified TacticalMarker message. Does not implicitly {@link tactical.TacticalMarker.verify|verify} messages.
         * @param message TacticalMarker message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: tactical.ITacticalMarker, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified TacticalMarker message, length delimited. Does not implicitly {@link tactical.TacticalMarker.verify|verify} messages.
         * @param message TacticalMarker message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: tactical.ITacticalMarker, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a TacticalMarker message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns TacticalMarker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): tactical.TacticalMarker;

        /**
         * Decodes a TacticalMarker message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns TacticalMarker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): tactical.TacticalMarker;

        /**
         * Verifies a TacticalMarker message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a TacticalMarker message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns TacticalMarker
         */
        public static fromObject(object: { [k: string]: any }): tactical.TacticalMarker;

        /**
         * Creates a plain object from a TacticalMarker message. Also converts values to other types if specified.
         * @param message TacticalMarker
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: tactical.TacticalMarker, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this TacticalMarker to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for TacticalMarker
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }

    /** Properties of a MeshDelta. */
    interface IMeshDelta {

        /** MeshDelta markers */
        markers?: (tactical.ITacticalMarker[]|null);
    }

    /** Represents a MeshDelta. */
    class MeshDelta implements IMeshDelta {

        /**
         * Constructs a new MeshDelta.
         * @param [properties] Properties to set
         */
        constructor(properties?: tactical.IMeshDelta);

        /** MeshDelta markers. */
        public markers: tactical.ITacticalMarker[];

        /**
         * Creates a new MeshDelta instance using the specified properties.
         * @param [properties] Properties to set
         * @returns MeshDelta instance
         */
        public static create(properties?: tactical.IMeshDelta): tactical.MeshDelta;

        /**
         * Encodes the specified MeshDelta message. Does not implicitly {@link tactical.MeshDelta.verify|verify} messages.
         * @param message MeshDelta message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encode(message: tactical.IMeshDelta, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Encodes the specified MeshDelta message, length delimited. Does not implicitly {@link tactical.MeshDelta.verify|verify} messages.
         * @param message MeshDelta message or plain object to encode
         * @param [writer] Writer to encode to
         * @returns Writer
         */
        public static encodeDelimited(message: tactical.IMeshDelta, writer?: $protobuf.Writer): $protobuf.Writer;

        /**
         * Decodes a MeshDelta message from the specified reader or buffer.
         * @param reader Reader or buffer to decode from
         * @param [length] Message length if known beforehand
         * @returns MeshDelta
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decode(reader: ($protobuf.Reader|Uint8Array), length?: number): tactical.MeshDelta;

        /**
         * Decodes a MeshDelta message from the specified reader or buffer, length delimited.
         * @param reader Reader or buffer to decode from
         * @returns MeshDelta
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        public static decodeDelimited(reader: ($protobuf.Reader|Uint8Array)): tactical.MeshDelta;

        /**
         * Verifies a MeshDelta message.
         * @param message Plain object to verify
         * @returns `null` if valid, otherwise the reason why it is not
         */
        public static verify(message: { [k: string]: any }): (string|null);

        /**
         * Creates a MeshDelta message from a plain object. Also converts values to their respective internal types.
         * @param object Plain object
         * @returns MeshDelta
         */
        public static fromObject(object: { [k: string]: any }): tactical.MeshDelta;

        /**
         * Creates a plain object from a MeshDelta message. Also converts values to other types if specified.
         * @param message MeshDelta
         * @param [options] Conversion options
         * @returns Plain object
         */
        public static toObject(message: tactical.MeshDelta, options?: $protobuf.IConversionOptions): { [k: string]: any };

        /**
         * Converts this MeshDelta to JSON.
         * @returns JSON object
         */
        public toJSON(): { [k: string]: any };

        /**
         * Gets the default type url for MeshDelta
         * @param [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns The default type url
         */
        public static getTypeUrl(typeUrlPrefix?: string): string;
    }
}
