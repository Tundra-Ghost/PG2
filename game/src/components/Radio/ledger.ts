import { useSyncExternalStore } from 'react';
import { stations, type Key } from './frequencies';
import { stampBook, localStamps, type StampStore } from '../stampBook';

export const prefix = 'pigeon-chess:radio:1:';
type Label = Key | 'relay' | 'aerial';
const labels: Label[] = [...stations.map((s) => s.id), 'relay', 'aerial'];
export const makeLog = (access: StampStore) => stampBook(prefix, labels, access);
export const ledger = localStamps('air checks', prefix, labels);
export const useLog = () => useSyncExternalStore(ledger.subscribe, ledger.read, ledger.read);
