import struct
from enum import Enum
from typing import Any


class S7DataType(str, Enum):
    BOOL = "BOOL"
    BYTE = "BYTE"
    WORD = "WORD"
    DWORD = "DWORD"
    INT = "INT"
    DINT = "DINT"
    REAL = "REAL"
    STRING = "STRING"


# ── Read helpers ──────────────────────────────────────────────────────────────

def read_bool(data: bytearray, byte_offset: int, bit_offset: int) -> bool:
    return bool((data[byte_offset] >> bit_offset) & 1)

def read_byte(data: bytearray, byte_offset: int) -> int:
    return data[byte_offset]

def read_int(data: bytearray, byte_offset: int) -> int:
    return struct.unpack_from(">h", data, byte_offset)[0]

def read_dint(data: bytearray, byte_offset: int) -> int:
    return struct.unpack_from(">i", data, byte_offset)[0]

def read_word(data: bytearray, byte_offset: int) -> int:
    return struct.unpack_from(">H", data, byte_offset)[0]

def read_dword(data: bytearray, byte_offset: int) -> int:
    return struct.unpack_from(">I", data, byte_offset)[0]

def read_real(data: bytearray, byte_offset: int) -> float:
    return round(struct.unpack_from(">f", data, byte_offset)[0], 4)

def read_string(data: bytearray, byte_offset: int) -> str:
    actual_len = data[byte_offset + 1]
    return data[byte_offset + 2: byte_offset + 2 + actual_len].decode("latin-1")


# ── Write helpers ─────────────────────────────────────────────────────────────

def write_bool(data: bytearray, byte_offset: int, bit_offset: int, value: bool) -> None:
    if value:
        data[byte_offset] |= (1 << bit_offset)
    else:
        data[byte_offset] &= ~(1 << bit_offset)

def write_int(data: bytearray, byte_offset: int, value: int) -> None:
    struct.pack_into(">h", data, byte_offset, value)

def write_dint(data: bytearray, byte_offset: int, value: int) -> None:
    struct.pack_into(">i", data, byte_offset, value)

def write_word(data: bytearray, byte_offset: int, value: int) -> None:
    struct.pack_into(">H", data, byte_offset, value)

def write_dword(data: bytearray, byte_offset: int, value: int) -> None:
    struct.pack_into(">I", data, byte_offset, value)

def write_real(data: bytearray, byte_offset: int, value: float) -> None:
    struct.pack_into(">f", data, byte_offset, value)

def write_string(data: bytearray, byte_offset: int, value: str, max_len: int = 254) -> None:
    encoded = value.encode("latin-1", errors="replace")[:max_len]
    data[byte_offset] = max_len
    data[byte_offset + 1] = len(encoded)
    data[byte_offset + 2: byte_offset + 2 + len(encoded)] = encoded


# ── Dispatch tables ───────────────────────────────────────────────────────────

READERS = {
    S7DataType.BOOL:   lambda d, o, b=0: read_bool(d, o, b),
    S7DataType.BYTE:   lambda d, o, b=0: read_byte(d, o),
    S7DataType.INT:    lambda d, o, b=0: read_int(d, o),
    S7DataType.DINT:   lambda d, o, b=0: read_dint(d, o),
    S7DataType.WORD:   lambda d, o, b=0: read_word(d, o),
    S7DataType.DWORD:  lambda d, o, b=0: read_dword(d, o),
    S7DataType.REAL:   lambda d, o, b=0: read_real(d, o),
    S7DataType.STRING: lambda d, o, b=0: read_string(d, o),
}

TYPE_SIZES = {
    S7DataType.BOOL:   1,
    S7DataType.BYTE:   1,
    S7DataType.INT:    2,
    S7DataType.DINT:   4,
    S7DataType.WORD:   2,
    S7DataType.DWORD:  4,
    S7DataType.REAL:   4,
    S7DataType.STRING: 256,
}


def decode_value(data: bytearray, data_type: S7DataType, byte_offset: int, bit_offset: int = 0) -> Any:
    reader = READERS.get(data_type)
    if reader is None:
        raise ValueError(f"Unsupported data type: {data_type}")
    if data_type == S7DataType.BOOL:
        return reader(data, byte_offset, bit_offset)
    return reader(data, byte_offset)
