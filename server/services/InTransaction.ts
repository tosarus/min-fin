import { transactionContext } from '../database';
import { BaseService } from './BaseService';

export function InTransaction<Service extends BaseService>() {
  return function (target: Service, propertyKey: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = function (...args: any[]) {
      const self = this as Service;
      // Un-awaited work spawned inside would inherit the context and could
      // outlive the transaction; keep everything awaited within the method.
      return self.getManager().transaction((qm) => transactionContext.run(qm, () => method.apply(self, args)));
    };
  };
}
