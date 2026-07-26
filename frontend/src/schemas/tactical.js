/*eslint-disable block-scoped-var, id-length, no-control-regex, no-magic-numbers, no-prototype-builtins, no-redeclare, no-shadow, no-var, sort-vars*/
import * as $protobuf from "protobufjs/minimal";

// Common aliases
const $Reader = $protobuf.Reader, $Writer = $protobuf.Writer, $util = $protobuf.util;

// Exported root namespace
const $root = $protobuf.roots["default"] || ($protobuf.roots["default"] = {});

export const tactical = $root.tactical = (() => {

    /**
     * Namespace tactical.
     * @exports tactical
     * @namespace
     */
    const tactical = {};

    tactical.CoordinateHistory = (function() {

        /**
         * Properties of a CoordinateHistory.
         * @memberof tactical
         * @interface ICoordinateHistory
         * @property {number|null} [lat] CoordinateHistory lat
         * @property {number|null} [lon] CoordinateHistory lon
         */

        /**
         * Constructs a new CoordinateHistory.
         * @memberof tactical
         * @classdesc Represents a CoordinateHistory.
         * @implements ICoordinateHistory
         * @constructor
         * @param {tactical.ICoordinateHistory=} [properties] Properties to set
         */
        function CoordinateHistory(properties) {
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null)
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * CoordinateHistory lat.
         * @member {number} lat
         * @memberof tactical.CoordinateHistory
         * @instance
         */
        CoordinateHistory.prototype.lat = 0;

        /**
         * CoordinateHistory lon.
         * @member {number} lon
         * @memberof tactical.CoordinateHistory
         * @instance
         */
        CoordinateHistory.prototype.lon = 0;

        /**
         * Creates a new CoordinateHistory instance using the specified properties.
         * @function create
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {tactical.ICoordinateHistory=} [properties] Properties to set
         * @returns {tactical.CoordinateHistory} CoordinateHistory instance
         */
        CoordinateHistory.create = function create(properties) {
            return new CoordinateHistory(properties);
        };

        /**
         * Encodes the specified CoordinateHistory message. Does not implicitly {@link tactical.CoordinateHistory.verify|verify} messages.
         * @function encode
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {tactical.ICoordinateHistory} message CoordinateHistory message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        CoordinateHistory.encode = function encode(message, writer) {
            if (!writer)
                writer = $Writer.create();
            if (message.lat != null && Object.hasOwnProperty.call(message, "lat"))
                writer.uint32(/* id 1, wireType 1 =*/9).double(message.lat);
            if (message.lon != null && Object.hasOwnProperty.call(message, "lon"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.lon);
            return writer;
        };

        /**
         * Encodes the specified CoordinateHistory message, length delimited. Does not implicitly {@link tactical.CoordinateHistory.verify|verify} messages.
         * @function encodeDelimited
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {tactical.ICoordinateHistory} message CoordinateHistory message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        CoordinateHistory.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer).ldelim();
        };

        /**
         * Decodes a CoordinateHistory message from the specified reader or buffer.
         * @function decode
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {tactical.CoordinateHistory} CoordinateHistory
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        CoordinateHistory.decode = function decode(reader, length, error) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            let end = length === undefined ? reader.len : reader.pos + length, message = new $root.tactical.CoordinateHistory();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.lat = reader.double();
                        break;
                    }
                case 2: {
                        message.lon = reader.double();
                        break;
                    }
                default:
                    reader.skipType(tag & 7);
                    break;
                }
            }
            return message;
        };

        /**
         * Decodes a CoordinateHistory message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {tactical.CoordinateHistory} CoordinateHistory
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        CoordinateHistory.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a CoordinateHistory message.
         * @function verify
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        CoordinateHistory.verify = function verify(message) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (message.lat != null && message.hasOwnProperty("lat"))
                if (typeof message.lat !== "number")
                    return "lat: number expected";
            if (message.lon != null && message.hasOwnProperty("lon"))
                if (typeof message.lon !== "number")
                    return "lon: number expected";
            return null;
        };

        /**
         * Creates a CoordinateHistory message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {tactical.CoordinateHistory} CoordinateHistory
         */
        CoordinateHistory.fromObject = function fromObject(object) {
            if (object instanceof $root.tactical.CoordinateHistory)
                return object;
            let message = new $root.tactical.CoordinateHistory();
            if (object.lat != null)
                message.lat = Number(object.lat);
            if (object.lon != null)
                message.lon = Number(object.lon);
            return message;
        };

        /**
         * Creates a plain object from a CoordinateHistory message. Also converts values to other types if specified.
         * @function toObject
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {tactical.CoordinateHistory} message CoordinateHistory
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        CoordinateHistory.toObject = function toObject(message, options) {
            if (!options)
                options = {};
            let object = {};
            if (options.defaults) {
                object.lat = 0;
                object.lon = 0;
            }
            if (message.lat != null && message.hasOwnProperty("lat"))
                object.lat = options.json && !isFinite(message.lat) ? String(message.lat) : message.lat;
            if (message.lon != null && message.hasOwnProperty("lon"))
                object.lon = options.json && !isFinite(message.lon) ? String(message.lon) : message.lon;
            return object;
        };

        /**
         * Converts this CoordinateHistory to JSON.
         * @function toJSON
         * @memberof tactical.CoordinateHistory
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        CoordinateHistory.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for CoordinateHistory
         * @function getTypeUrl
         * @memberof tactical.CoordinateHistory
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        CoordinateHistory.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/tactical.CoordinateHistory";
        };

        return CoordinateHistory;
    })();

    tactical.TacticalMarker = (function() {

        /**
         * Properties of a TacticalMarker.
         * @memberof tactical
         * @interface ITacticalMarker
         * @property {string|null} [id] TacticalMarker id
         * @property {number|null} [lat] TacticalMarker lat
         * @property {number|null} [lon] TacticalMarker lon
         * @property {number|null} [alt] TacticalMarker alt
         * @property {string|null} [sidc] TacticalMarker sidc
         * @property {number|Long|null} [timestamp] TacticalMarker timestamp
         * @property {Array.<tactical.ICoordinateHistory>|null} [history] TacticalMarker history
         */

        /**
         * Constructs a new TacticalMarker.
         * @memberof tactical
         * @classdesc Represents a TacticalMarker.
         * @implements ITacticalMarker
         * @constructor
         * @param {tactical.ITacticalMarker=} [properties] Properties to set
         */
        function TacticalMarker(properties) {
            this.history = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null)
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * TacticalMarker id.
         * @member {string} id
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.id = "";

        /**
         * TacticalMarker lat.
         * @member {number} lat
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.lat = 0;

        /**
         * TacticalMarker lon.
         * @member {number} lon
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.lon = 0;

        /**
         * TacticalMarker alt.
         * @member {number} alt
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.alt = 0;

        /**
         * TacticalMarker sidc.
         * @member {string} sidc
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.sidc = "";

        /**
         * TacticalMarker timestamp.
         * @member {number|Long} timestamp
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.timestamp = $util.Long ? $util.Long.fromBits(0,0,true) : 0;

        /**
         * TacticalMarker history.
         * @member {Array.<tactical.ICoordinateHistory>} history
         * @memberof tactical.TacticalMarker
         * @instance
         */
        TacticalMarker.prototype.history = $util.emptyArray;

        /**
         * Creates a new TacticalMarker instance using the specified properties.
         * @function create
         * @memberof tactical.TacticalMarker
         * @static
         * @param {tactical.ITacticalMarker=} [properties] Properties to set
         * @returns {tactical.TacticalMarker} TacticalMarker instance
         */
        TacticalMarker.create = function create(properties) {
            return new TacticalMarker(properties);
        };

        /**
         * Encodes the specified TacticalMarker message. Does not implicitly {@link tactical.TacticalMarker.verify|verify} messages.
         * @function encode
         * @memberof tactical.TacticalMarker
         * @static
         * @param {tactical.ITacticalMarker} message TacticalMarker message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        TacticalMarker.encode = function encode(message, writer) {
            if (!writer)
                writer = $Writer.create();
            if (message.id != null && Object.hasOwnProperty.call(message, "id"))
                writer.uint32(/* id 1, wireType 2 =*/10).string(message.id);
            if (message.lat != null && Object.hasOwnProperty.call(message, "lat"))
                writer.uint32(/* id 2, wireType 1 =*/17).double(message.lat);
            if (message.lon != null && Object.hasOwnProperty.call(message, "lon"))
                writer.uint32(/* id 3, wireType 1 =*/25).double(message.lon);
            if (message.alt != null && Object.hasOwnProperty.call(message, "alt"))
                writer.uint32(/* id 4, wireType 1 =*/33).double(message.alt);
            if (message.sidc != null && Object.hasOwnProperty.call(message, "sidc"))
                writer.uint32(/* id 5, wireType 2 =*/42).string(message.sidc);
            if (message.timestamp != null && Object.hasOwnProperty.call(message, "timestamp"))
                writer.uint32(/* id 6, wireType 0 =*/48).uint64(message.timestamp);
            if (message.history != null && message.history.length)
                for (let i = 0; i < message.history.length; ++i)
                    $root.tactical.CoordinateHistory.encode(message.history[i], writer.uint32(/* id 7, wireType 2 =*/58).fork()).ldelim();
            return writer;
        };

        /**
         * Encodes the specified TacticalMarker message, length delimited. Does not implicitly {@link tactical.TacticalMarker.verify|verify} messages.
         * @function encodeDelimited
         * @memberof tactical.TacticalMarker
         * @static
         * @param {tactical.ITacticalMarker} message TacticalMarker message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        TacticalMarker.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer).ldelim();
        };

        /**
         * Decodes a TacticalMarker message from the specified reader or buffer.
         * @function decode
         * @memberof tactical.TacticalMarker
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {tactical.TacticalMarker} TacticalMarker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        TacticalMarker.decode = function decode(reader, length, error) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            let end = length === undefined ? reader.len : reader.pos + length, message = new $root.tactical.TacticalMarker();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        message.id = reader.string();
                        break;
                    }
                case 2: {
                        message.lat = reader.double();
                        break;
                    }
                case 3: {
                        message.lon = reader.double();
                        break;
                    }
                case 4: {
                        message.alt = reader.double();
                        break;
                    }
                case 5: {
                        message.sidc = reader.string();
                        break;
                    }
                case 6: {
                        message.timestamp = reader.uint64();
                        break;
                    }
                case 7: {
                        if (!(message.history && message.history.length))
                            message.history = [];
                        message.history.push($root.tactical.CoordinateHistory.decode(reader, reader.uint32()));
                        break;
                    }
                default:
                    reader.skipType(tag & 7);
                    break;
                }
            }
            return message;
        };

        /**
         * Decodes a TacticalMarker message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof tactical.TacticalMarker
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {tactical.TacticalMarker} TacticalMarker
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        TacticalMarker.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a TacticalMarker message.
         * @function verify
         * @memberof tactical.TacticalMarker
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        TacticalMarker.verify = function verify(message) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (message.id != null && message.hasOwnProperty("id"))
                if (!$util.isString(message.id))
                    return "id: string expected";
            if (message.lat != null && message.hasOwnProperty("lat"))
                if (typeof message.lat !== "number")
                    return "lat: number expected";
            if (message.lon != null && message.hasOwnProperty("lon"))
                if (typeof message.lon !== "number")
                    return "lon: number expected";
            if (message.alt != null && message.hasOwnProperty("alt"))
                if (typeof message.alt !== "number")
                    return "alt: number expected";
            if (message.sidc != null && message.hasOwnProperty("sidc"))
                if (!$util.isString(message.sidc))
                    return "sidc: string expected";
            if (message.timestamp != null && message.hasOwnProperty("timestamp"))
                if (!$util.isInteger(message.timestamp) && !(message.timestamp && $util.isInteger(message.timestamp.low) && $util.isInteger(message.timestamp.high)))
                    return "timestamp: integer|Long expected";
            if (message.history != null && message.hasOwnProperty("history")) {
                if (!Array.isArray(message.history))
                    return "history: array expected";
                for (let i = 0; i < message.history.length; ++i) {
                    let error = $root.tactical.CoordinateHistory.verify(message.history[i]);
                    if (error)
                        return "history." + error;
                }
            }
            return null;
        };

        /**
         * Creates a TacticalMarker message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof tactical.TacticalMarker
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {tactical.TacticalMarker} TacticalMarker
         */
        TacticalMarker.fromObject = function fromObject(object) {
            if (object instanceof $root.tactical.TacticalMarker)
                return object;
            let message = new $root.tactical.TacticalMarker();
            if (object.id != null)
                message.id = String(object.id);
            if (object.lat != null)
                message.lat = Number(object.lat);
            if (object.lon != null)
                message.lon = Number(object.lon);
            if (object.alt != null)
                message.alt = Number(object.alt);
            if (object.sidc != null)
                message.sidc = String(object.sidc);
            if (object.timestamp != null)
                if ($util.Long)
                    (message.timestamp = $util.Long.fromValue(object.timestamp)).unsigned = true;
                else if (typeof object.timestamp === "string")
                    message.timestamp = parseInt(object.timestamp, 10);
                else if (typeof object.timestamp === "number")
                    message.timestamp = object.timestamp;
                else if (typeof object.timestamp === "object")
                    message.timestamp = new $util.LongBits(object.timestamp.low >>> 0, object.timestamp.high >>> 0).toNumber(true);
            if (object.history) {
                if (!Array.isArray(object.history))
                    throw TypeError(".tactical.TacticalMarker.history: array expected");
                message.history = [];
                for (let i = 0; i < object.history.length; ++i) {
                    if (typeof object.history[i] !== "object")
                        throw TypeError(".tactical.TacticalMarker.history: object expected");
                    message.history[i] = $root.tactical.CoordinateHistory.fromObject(object.history[i]);
                }
            }
            return message;
        };

        /**
         * Creates a plain object from a TacticalMarker message. Also converts values to other types if specified.
         * @function toObject
         * @memberof tactical.TacticalMarker
         * @static
         * @param {tactical.TacticalMarker} message TacticalMarker
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        TacticalMarker.toObject = function toObject(message, options) {
            if (!options)
                options = {};
            let object = {};
            if (options.arrays || options.defaults)
                object.history = [];
            if (options.defaults) {
                object.id = "";
                object.lat = 0;
                object.lon = 0;
                object.alt = 0;
                object.sidc = "";
                if ($util.Long) {
                    let long = new $util.Long(0, 0, true);
                    object.timestamp = options.longs === String ? long.toString() : options.longs === Number ? long.toNumber() : long;
                } else
                    object.timestamp = options.longs === String ? "0" : 0;
            }
            if (message.id != null && message.hasOwnProperty("id"))
                object.id = message.id;
            if (message.lat != null && message.hasOwnProperty("lat"))
                object.lat = options.json && !isFinite(message.lat) ? String(message.lat) : message.lat;
            if (message.lon != null && message.hasOwnProperty("lon"))
                object.lon = options.json && !isFinite(message.lon) ? String(message.lon) : message.lon;
            if (message.alt != null && message.hasOwnProperty("alt"))
                object.alt = options.json && !isFinite(message.alt) ? String(message.alt) : message.alt;
            if (message.sidc != null && message.hasOwnProperty("sidc"))
                object.sidc = message.sidc;
            if (message.timestamp != null && message.hasOwnProperty("timestamp"))
                if (typeof message.timestamp === "number")
                    object.timestamp = options.longs === String ? String(message.timestamp) : message.timestamp;
                else
                    object.timestamp = options.longs === String ? $util.Long.prototype.toString.call(message.timestamp) : options.longs === Number ? new $util.LongBits(message.timestamp.low >>> 0, message.timestamp.high >>> 0).toNumber(true) : message.timestamp;
            if (message.history && message.history.length) {
                object.history = [];
                for (let j = 0; j < message.history.length; ++j)
                    object.history[j] = $root.tactical.CoordinateHistory.toObject(message.history[j], options);
            }
            return object;
        };

        /**
         * Converts this TacticalMarker to JSON.
         * @function toJSON
         * @memberof tactical.TacticalMarker
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        TacticalMarker.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for TacticalMarker
         * @function getTypeUrl
         * @memberof tactical.TacticalMarker
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        TacticalMarker.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/tactical.TacticalMarker";
        };

        return TacticalMarker;
    })();

    tactical.MeshDelta = (function() {

        /**
         * Properties of a MeshDelta.
         * @memberof tactical
         * @interface IMeshDelta
         * @property {Array.<tactical.ITacticalMarker>|null} [markers] MeshDelta markers
         */

        /**
         * Constructs a new MeshDelta.
         * @memberof tactical
         * @classdesc Represents a MeshDelta.
         * @implements IMeshDelta
         * @constructor
         * @param {tactical.IMeshDelta=} [properties] Properties to set
         */
        function MeshDelta(properties) {
            this.markers = [];
            if (properties)
                for (let keys = Object.keys(properties), i = 0; i < keys.length; ++i)
                    if (properties[keys[i]] != null)
                        this[keys[i]] = properties[keys[i]];
        }

        /**
         * MeshDelta markers.
         * @member {Array.<tactical.ITacticalMarker>} markers
         * @memberof tactical.MeshDelta
         * @instance
         */
        MeshDelta.prototype.markers = $util.emptyArray;

        /**
         * Creates a new MeshDelta instance using the specified properties.
         * @function create
         * @memberof tactical.MeshDelta
         * @static
         * @param {tactical.IMeshDelta=} [properties] Properties to set
         * @returns {tactical.MeshDelta} MeshDelta instance
         */
        MeshDelta.create = function create(properties) {
            return new MeshDelta(properties);
        };

        /**
         * Encodes the specified MeshDelta message. Does not implicitly {@link tactical.MeshDelta.verify|verify} messages.
         * @function encode
         * @memberof tactical.MeshDelta
         * @static
         * @param {tactical.IMeshDelta} message MeshDelta message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        MeshDelta.encode = function encode(message, writer) {
            if (!writer)
                writer = $Writer.create();
            if (message.markers != null && message.markers.length)
                for (let i = 0; i < message.markers.length; ++i)
                    $root.tactical.TacticalMarker.encode(message.markers[i], writer.uint32(/* id 1, wireType 2 =*/10).fork()).ldelim();
            return writer;
        };

        /**
         * Encodes the specified MeshDelta message, length delimited. Does not implicitly {@link tactical.MeshDelta.verify|verify} messages.
         * @function encodeDelimited
         * @memberof tactical.MeshDelta
         * @static
         * @param {tactical.IMeshDelta} message MeshDelta message or plain object to encode
         * @param {$protobuf.Writer} [writer] Writer to encode to
         * @returns {$protobuf.Writer} Writer
         */
        MeshDelta.encodeDelimited = function encodeDelimited(message, writer) {
            return this.encode(message, writer).ldelim();
        };

        /**
         * Decodes a MeshDelta message from the specified reader or buffer.
         * @function decode
         * @memberof tactical.MeshDelta
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @param {number} [length] Message length if known beforehand
         * @returns {tactical.MeshDelta} MeshDelta
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        MeshDelta.decode = function decode(reader, length, error) {
            if (!(reader instanceof $Reader))
                reader = $Reader.create(reader);
            let end = length === undefined ? reader.len : reader.pos + length, message = new $root.tactical.MeshDelta();
            while (reader.pos < end) {
                let tag = reader.uint32();
                if (tag === error)
                    break;
                switch (tag >>> 3) {
                case 1: {
                        if (!(message.markers && message.markers.length))
                            message.markers = [];
                        message.markers.push($root.tactical.TacticalMarker.decode(reader, reader.uint32()));
                        break;
                    }
                default:
                    reader.skipType(tag & 7);
                    break;
                }
            }
            return message;
        };

        /**
         * Decodes a MeshDelta message from the specified reader or buffer, length delimited.
         * @function decodeDelimited
         * @memberof tactical.MeshDelta
         * @static
         * @param {$protobuf.Reader|Uint8Array} reader Reader or buffer to decode from
         * @returns {tactical.MeshDelta} MeshDelta
         * @throws {Error} If the payload is not a reader or valid buffer
         * @throws {$protobuf.util.ProtocolError} If required fields are missing
         */
        MeshDelta.decodeDelimited = function decodeDelimited(reader) {
            if (!(reader instanceof $Reader))
                reader = new $Reader(reader);
            return this.decode(reader, reader.uint32());
        };

        /**
         * Verifies a MeshDelta message.
         * @function verify
         * @memberof tactical.MeshDelta
         * @static
         * @param {Object.<string,*>} message Plain object to verify
         * @returns {string|null} `null` if valid, otherwise the reason why it is not
         */
        MeshDelta.verify = function verify(message) {
            if (typeof message !== "object" || message === null)
                return "object expected";
            if (message.markers != null && message.hasOwnProperty("markers")) {
                if (!Array.isArray(message.markers))
                    return "markers: array expected";
                for (let i = 0; i < message.markers.length; ++i) {
                    let error = $root.tactical.TacticalMarker.verify(message.markers[i]);
                    if (error)
                        return "markers." + error;
                }
            }
            return null;
        };

        /**
         * Creates a MeshDelta message from a plain object. Also converts values to their respective internal types.
         * @function fromObject
         * @memberof tactical.MeshDelta
         * @static
         * @param {Object.<string,*>} object Plain object
         * @returns {tactical.MeshDelta} MeshDelta
         */
        MeshDelta.fromObject = function fromObject(object) {
            if (object instanceof $root.tactical.MeshDelta)
                return object;
            let message = new $root.tactical.MeshDelta();
            if (object.markers) {
                if (!Array.isArray(object.markers))
                    throw TypeError(".tactical.MeshDelta.markers: array expected");
                message.markers = [];
                for (let i = 0; i < object.markers.length; ++i) {
                    if (typeof object.markers[i] !== "object")
                        throw TypeError(".tactical.MeshDelta.markers: object expected");
                    message.markers[i] = $root.tactical.TacticalMarker.fromObject(object.markers[i]);
                }
            }
            return message;
        };

        /**
         * Creates a plain object from a MeshDelta message. Also converts values to other types if specified.
         * @function toObject
         * @memberof tactical.MeshDelta
         * @static
         * @param {tactical.MeshDelta} message MeshDelta
         * @param {$protobuf.IConversionOptions} [options] Conversion options
         * @returns {Object.<string,*>} Plain object
         */
        MeshDelta.toObject = function toObject(message, options) {
            if (!options)
                options = {};
            let object = {};
            if (options.arrays || options.defaults)
                object.markers = [];
            if (message.markers && message.markers.length) {
                object.markers = [];
                for (let j = 0; j < message.markers.length; ++j)
                    object.markers[j] = $root.tactical.TacticalMarker.toObject(message.markers[j], options);
            }
            return object;
        };

        /**
         * Converts this MeshDelta to JSON.
         * @function toJSON
         * @memberof tactical.MeshDelta
         * @instance
         * @returns {Object.<string,*>} JSON object
         */
        MeshDelta.prototype.toJSON = function toJSON() {
            return this.constructor.toObject(this, $protobuf.util.toJSONOptions);
        };

        /**
         * Gets the default type url for MeshDelta
         * @function getTypeUrl
         * @memberof tactical.MeshDelta
         * @static
         * @param {string} [typeUrlPrefix] your custom typeUrlPrefix(default "type.googleapis.com")
         * @returns {string} The default type url
         */
        MeshDelta.getTypeUrl = function getTypeUrl(typeUrlPrefix) {
            if (typeUrlPrefix === undefined) {
                typeUrlPrefix = "type.googleapis.com";
            }
            return typeUrlPrefix + "/tactical.MeshDelta";
        };

        return MeshDelta;
    })();

    return tactical;
})();

export { $root as default };
