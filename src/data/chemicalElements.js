// Chemical element reference data.
//
// Atomic weights:
// CIAAW Abridged Standard Atomic Weights 2024.
// https://www.ciaaw.org/abridged-atomic-weights.htm
//
// Layout convention:
// Group 3 contains Sc, Y, Lu and Lr.
//
// A null standard atomic weight indicates that
// no standard atomic weight has been assigned.
//
// Atomic numbers are permanent element identifiers.

export const DATA_VERSION = '2024';

export const BLOCKS = Object.freeze({
    s: {
        label: 's-block',
        color: '#FCA5A5'
    },
    p: {
        label: 'p-block',
        color: '#FDE68A'
    },
    d: {
        label: 'd-block',
        color: '#93C5FD'
    },
    f: {
        label: 'f-block',
        color: '#C4B5FD'
    }
});

// Fields:
// Symbol | Name | Abridged standard atomic weight
//
// Array order corresponds to atomic number.
// A dash indicates an unassigned atomic weight.

const rawData = `
H|Hydrogen|1.0080
He|Helium|4.0026
Li|Lithium|6.94
Be|Beryllium|9.0122
B|Boron|10.81
C|Carbon|12.011
N|Nitrogen|14.007
O|Oxygen|15.999
F|Fluorine|18.998
Ne|Neon|20.180
Na|Sodium|22.990
Mg|Magnesium|24.305
Al|Aluminium|26.982
Si|Silicon|28.085
P|Phosphorus|30.974
S|Sulfur|32.06
Cl|Chlorine|35.45
Ar|Argon|39.95
K|Potassium|39.098
Ca|Calcium|40.078
Sc|Scandium|44.956
Ti|Titanium|47.867
V|Vanadium|50.942
Cr|Chromium|51.996
Mn|Manganese|54.938
Fe|Iron|55.845
Co|Cobalt|58.933
Ni|Nickel|58.693
Cu|Copper|63.546
Zn|Zinc|65.38
Ga|Gallium|69.723
Ge|Germanium|72.630
As|Arsenic|74.922
Se|Selenium|78.971
Br|Bromine|79.904
Kr|Krypton|83.798
Rb|Rubidium|85.468
Sr|Strontium|87.62
Y|Yttrium|88.906
Zr|Zirconium|91.222
Nb|Niobium|92.906
Mo|Molybdenum|95.95
Tc|Technetium|-
Ru|Ruthenium|101.07
Rh|Rhodium|102.91
Pd|Palladium|106.42
Ag|Silver|107.87
Cd|Cadmium|112.41
In|Indium|114.82
Sn|Tin|118.71
Sb|Antimony|121.76
Te|Tellurium|127.60
I|Iodine|126.90
Xe|Xenon|131.29
Cs|Caesium|132.91
Ba|Barium|137.33
La|Lanthanum|138.91
Ce|Cerium|140.12
Pr|Praseodymium|140.91
Nd|Neodymium|144.24
Pm|Promethium|-
Sm|Samarium|150.36
Eu|Europium|151.96
Gd|Gadolinium|157.25
Tb|Terbium|158.93
Dy|Dysprosium|162.50
Ho|Holmium|164.93
Er|Erbium|167.26
Tm|Thulium|168.93
Yb|Ytterbium|173.05
Lu|Lutetium|174.97
Hf|Hafnium|178.49
Ta|Tantalum|180.95
W|Tungsten|183.84
Re|Rhenium|186.21
Os|Osmium|190.23
Ir|Iridium|192.22
Pt|Platinum|195.08
Au|Gold|196.97
Hg|Mercury|200.59
Tl|Thallium|204.38
Pb|Lead|207.2
Bi|Bismuth|208.98
Po|Polonium|-
At|Astatine|-
Rn|Radon|-
Fr|Francium|-
Ra|Radium|-
Ac|Actinium|-
Th|Thorium|232.04
Pa|Protactinium|231.04
U|Uranium|238.03
Np|Neptunium|-
Pu|Plutonium|-
Am|Americium|-
Cm|Curium|-
Bk|Berkelium|-
Cf|Californium|-
Es|Einsteinium|-
Fm|Fermium|-
Md|Mendelevium|-
No|Nobelium|-
Lr|Lawrencium|-
Rf|Rutherfordium|-
Db|Dubnium|-
Sg|Seaborgium|-
Bh|Bohrium|-
Hs|Hassium|-
Mt|Meitnerium|-
Ds|Darmstadtium|-
Rg|Roentgenium|-
Cn|Copernicium|-
Nh|Nihonium|-
Fl|Flerovium|-
Mc|Moscovium|-
Lv|Livermorium|-
Ts|Tennessine|-
Og|Oganesson|-
`.trim();

// Period boundaries.

const periodEnds = [
    2,
    10,
    18,
    36,
    54,
    86,
    118
];

function getPeriod(atomicNumber) {
    return periodEnds.findIndex(
        end => atomicNumber <= end
    ) + 1;
}

function getGroup(z) {
    if (z === 1) return 1;
    if (z === 2) return 18;

    if (z >= 3 && z <= 4) {
        return z - 2;
    }

    if (z >= 5 && z <= 10) {
        return z + 8;
    }

    if (z >= 11 && z <= 12) {
        return z - 10;
    }

    if (z >= 13 && z <= 18) {
        return z;
    }

    if (z >= 19 && z <= 36) {
        return z - 18;
    }

    if (z >= 37 && z <= 54) {
        return z - 36;
    }

    if (z >= 55 && z <= 56) {
        return z - 54;
    }

    if (z >= 57 && z <= 70) {
        return null;
    }

    if (z >= 71 && z <= 86) {
        return z - 68;
    }

    if (z >= 87 && z <= 88) {
        return z - 86;
    }

    if (z >= 89 && z <= 102) {
        return null;
    }

    if (z >= 103 && z <= 118) {
        return z - 100;
    }

    return null;
}

function getBlock(atomicNumber, group) {
    if (atomicNumber === 2) return 's';

    if (group === null) return 'f';

    if (group <= 2) return 's';

    if (group <= 12) return 'd';

    return 'p';
}

function getFamily(z, group) {
    if (z === 1) return 'Hydrogen';

    if (z >= 57 && z <= 71) {
        return 'Lanthanoid series';
    }

    if (z >= 89 && z <= 103) {
        return 'Actinoid series';
    }

    switch (group) {
        case 1:
            return 'Alkali metal group';

        case 2:
            return 'Alkaline earth metal group';

        case 13:
            return 'Boron group';

        case 14:
            return 'Carbon group';

        case 15:
            return 'Nitrogen group';

        case 16:
            return 'Chalcogen group';

        case 17:
            return 'Halogen group';

        case 18:
            return 'Noble gas group';

        default:
            return `d-block group ${group}`;
    }
}

function getOccurrence(atomicNumber) {
    return atomicNumber <= 94
        ? 'Naturally occurring, possibly in trace quantities'
        : 'Synthetic-only in the adopted reference classification';
}

function getPosition(atomicNumber, period, group) {
    // Detached f-block rows.

    if (atomicNumber >= 57 && atomicNumber <= 70) {
        return {
            row: 10,
            column: atomicNumber - 53
        };
    }

    if (atomicNumber >= 89 && atomicNumber <= 102) {
        return {
            row: 11,
            column: atomicNumber - 85
        };
    }

    // Row 1 is reserved for group headings.

    return {
        row: period + 1,
        column: group
    };
}

export const elements = Object.freeze(
    rawData.split('\n').map(
        (line, index) => {
            const [
                symbol,
                name,
                weight
            ] = line.split('|');

            const atomicNumber = index + 1;

            const period = getPeriod(
                atomicNumber
            );

            const group = getGroup(
                atomicNumber
            );

            const block = getBlock(
                atomicNumber,
                group
            );

            const position = getPosition(
                atomicNumber,
                period,
                group
            );

            return Object.freeze({
                id: atomicNumber,

                atomicNumber,
                symbol,
                name,

                standardAtomicWeight:
                    weight === '-' ? null : weight,

                protons: atomicNumber,

                // Applies to neutral atoms.
                electrons: atomicNumber,

                period,
                group,
                block,

                family: getFamily(
                    atomicNumber,
                    group
                ),

                occurrence: getOccurrence(
                    atomicNumber
                ),

                row: position.row,
                column: position.column
            });
        }
    )
);

export function getElement(atomicNumber) {
    const number = Number(atomicNumber);

    if (
        !Number.isInteger(number) ||
        number < 1 ||
        number > elements.length
    ) {
        return null;
    }

    return elements[number - 1];
}