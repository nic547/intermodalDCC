export abstract class Engine {
    id: string = crypto.randomUUID();
    address: number | null = null;
    functions: DccFunction[] = [];
    isForwards = true;
    speed = 0;
}

export class SimpleEngine extends Engine {}

export class PersistentEngine extends Engine {
    public override address: number = 3;
    public name = '';
    public notes = '';
    public tags: string[] = [];
    public created: Date = new Date();
    public lastModified: Date = new Date();
    public lastUsed: Date = new Date();
    public lastActiveSession: string | null = null;

    /**
     * Updates the PersistentEngine with the values from a (partial) PersistentEngine.
     * 
     * 1. For turning serialized objects from the db or json back into "current" Engines
     * 2. To apply modifications done on a copy
     * 
     * This function must ignore methods and the constructor, so external json can't do weird stuff
     * 
     * @param updatedEngine 
     * @returns the instance of PersistentEngine the values where applied to
     */
    
    updateWith(override: Partial<PersistentEngine>): PersistentEngine {
        this.id = override.id ?? this.id;
        this.name = override.name ?? this.name;
        this.notes = override.notes ?? this.notes;
        this.tags = override.tags ? [...override.tags] : this.tags;
        this.address = override.address ?? this.address;
        this.created = override.created ?? this.created;
        this.lastModified = override.lastModified ?? this.lastModified;
        this.lastUsed = override.lastUsed ?? this.lastUsed;
        this.lastActiveSession = override.lastActiveSession ?? this.lastActiveSession;

        this.functions = override.functions?.map((value) => {
            var updatedFunction = new DccFunction()
            updatedFunction.updateWith(value);
            return updatedFunction;
        }) ?? this.functions;

        return this;
    }

    clone(): PersistentEngine {
        const copy = new PersistentEngine().updateWith(this);
        copy.speed = this.speed;
        copy.isForwards = this.isForwards;
        return copy;
    }
}

export class DccFunction {
    static create(number: number, description: string = ''): DccFunction {
        const f = new DccFunction();
        f.number = number;
        f.description = description;
        return f;
    }

    updateWith(input: Partial<DccFunction>): void {
        this.number = input.number ?? this.number;
        this.description = input.description ?? this.description;
        this.duration = input.duration ?? this.duration;
        this.isActive = input.isActive ?? this.isActive;
        }

    number = 0;
    description = '';
    duration = 0;
    isActive = false;

    get displayName() {
        return this.description ? `F${this.number} - ${this.description}` : `F${this.number}`;
    }
}