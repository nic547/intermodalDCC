import { Injectable } from '@angular/core';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { DccFunction, PersistentEngine } from '../../engine/types';

@Injectable({
    providedIn: 'root',
})
export class DataService {
    private db: IDBPDatabase<appDb> | undefined;

    // Mostly for the tests - somehow doesn't work reliably when not an arrow function
    setup = async (dbName = 'intermodaldcc-db'): Promise<void> => {
        this.db = await openDB<appDb>(dbName, 1, {
            upgrade(db) {
                db?.createObjectStore('engines');
            },
        });
        console.log('Database upgrade complete');
    };

    async getEngine(key: string): Promise<PersistentEngine | null> {
        const engineObject = await this.db?.get('engines', key);
        if (engineObject) {
            return new PersistentEngine().updateWith(engineObject);
        }
        return null;
    }

    async addOrUpdateEngine(engine: PersistentEngine): Promise<void> {
        engine.lastUsed = new Date();
        await this.db?.put('engines', engine, engine.id);
    }

    async updateLastUsed(engine: PersistentEngine): Promise<void> {
        await this.db?.put('engines', engine, engine.id);
    }

    async deleteEngine(engine: PersistentEngine): Promise<void> {
        await this.db?.delete('engines', engine.id);
    }

    async getEngines(
        searchTerm = '',
        sortKey: 'lastUsed' | 'name' | 'created' | 'address' = 'lastUsed',
        desc = true,
    ): Promise<PersistentEngine[]> {
        const engines = (await this.db?.getAll('engines'))
            ?.filter((engine) => engine.name.includes(searchTerm) || engine.tags.some((tag) => tag.includes(searchTerm)))
            ?.sort((a, b) => {
                if (a[sortKey] < b[sortKey]) return desc ? 1 : -1;
                if (a[sortKey] > b[sortKey]) return desc ? -1 : 1;
                return 0;
            });
        return engines?.map((inputEngine) =>
            new PersistentEngine().updateWith(inputEngine)
        ) || [];
    }
}

interface appDb extends DBSchema {
    engines: {
        key: string;
        value: PersistentEngine;
    };
}
