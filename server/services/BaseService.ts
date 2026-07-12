import { Service } from 'typedi';
import { Creator, QueryManager, transactionContext } from '../database';

@Service()
export abstract class BaseService {
  constructor(private qm_: QueryManager) {}

  getManager() {
    return transactionContext.getStore() ?? this.qm_;
  }

  resolve<Class>(c: Creator<Class>): Class {
    return this.getManager().create(c);
  }
}
